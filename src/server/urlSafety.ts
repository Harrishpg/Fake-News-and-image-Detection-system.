import dns from 'node:dns/promises';
import net from 'node:net';
import type { GroundedSource } from '../lib/verificationTypes';

const BLOCKED_HOSTNAMES = new Set([
  'localhost',
  'localhost.localdomain',
  'metadata.google.internal',
  'metadata',
]);

export function isPrivateOrBlockedIp(ip: string): boolean {
  const normalized = ip.trim().toLowerCase();
  if (!normalized) return true;

  // Handle IPv4-mapped IPv6 addresses like ::ffff:127.0.0.1
  if (normalized.startsWith('::ffff:')) {
    const mappedV4 = normalized.slice('::ffff:'.length);
    if (net.isIPv4(mappedV4)) {
      return isPrivateOrBlockedIp(mappedV4);
    }
  }

  if (net.isIPv4(normalized)) {
    const parts = normalized.split('.').map(Number);
    if (parts.length !== 4 || parts.some((n) => Number.isNaN(n))) return true;
    const [a, b] = parts;

    if (a === 0) return true; // 0.0.0.0/8
    if (a === 10) return true; // 10.0.0.0/8
    if (a === 127) return true; // 127.0.0.0/8 loopback
    if (a === 169 && b === 254) return true; // 169.254.0.0/16 link-local / cloud metadata
    if (a === 172 && b >= 16 && b <= 31) return true; // 172.16.0.0/12
    if (a === 192 && b === 168) return true; // 192.168.0.0/16
    if (a === 100 && b >= 64 && b <= 127) return true; // 100.64.0.0/10 CGNAT
    if (a >= 224) return true; // Multicast & reserved
    return false;
  }

  if (net.isIPv6(normalized)) {
    if (normalized === '::' || normalized === '::1') return true;
    if (normalized.startsWith('fe80:')) return true; // Link-local
    if (normalized.startsWith('fc') || normalized.startsWith('fd')) return true; // Unique local
    if (normalized.startsWith('ff')) return true; // Multicast
    return false;
  }

  return true;
}

export function validatePublicUrlSyntax(rawUrl: string): { valid: boolean; url?: URL; error?: string } {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl.trim());
  } catch {
    return { valid: false, error: 'Invalid URL format.' };
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    return { valid: false, error: 'Only HTTP and HTTPS URLs are permitted.' };
  }

  if (parsed.username || parsed.password) {
    return { valid: false, error: 'URLs containing embedded credentials are not allowed.' };
  }

  const host = parsed.hostname.toLowerCase();
  if (
    !host ||
    BLOCKED_HOSTNAMES.has(host) ||
    host.endsWith('.local') ||
    host.endsWith('.internal') ||
    host.endsWith('.localhost')
  ) {
    return { valid: false, error: 'Private, local, or internal hostnames cannot be fetched.' };
  }

  if (net.isIP(host) && isPrivateOrBlockedIp(host)) {
    return { valid: false, error: 'Private or loopback IP addresses cannot be fetched.' };
  }

  return { valid: true, url: parsed };
}

export async function assertPublicResolvableUrl(rawUrl: string): Promise<URL> {
  const syntax = validatePublicUrlSyntax(rawUrl);
  if (!syntax.valid || !syntax.url) {
    throw new Error(syntax.error || 'Invalid URL.');
  }

  const host = syntax.url.hostname;
  if (net.isIP(host)) {
    if (isPrivateOrBlockedIp(host)) {
      throw new Error('Private or loopback IP addresses cannot be fetched.');
    }
    return syntax.url;
  }

  const addresses = await dns.lookup(host, { all: true });
  if (!addresses.length) {
    throw new Error('Could not resolve target domain.');
  }

  for (const addr of addresses) {
    if (isPrivateOrBlockedIp(addr.address)) {
      throw new Error('Target domain resolves to a restricted network address.');
    }
  }

  return syntax.url;
}

function decodeHtmlEntities(input: string): string {
  return input
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&nbsp;/gi, ' ')
    .replace(/&#(\d+);/g, (_, dec) => String.fromCharCode(Number(dec)));
}

export interface ExtractedArticleData {
  title: string;
  description: string;
  publishedTime: string;
  textContent: string;
}

export function extractArticleContentFromHtml(html: string, maxChars = 12000): ExtractedArticleData {
  const titleMatch =
    html.match(/<meta[^>]+property=["']og:title["'][^>]+content=["']([^"']+)["']/i) ??
    html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  const descMatch =
    html.match(/<meta[^>]+name=["']description["'][^>]+content=["']([^"']+)["']/i) ??
    html.match(/<meta[^>]+property=["']og:description["'][^>]+content=["']([^"']+)["']/i);
  const dateMatch =
    html.match(/<meta[^>]+property=["']article:published_time["'][^>]+content=["']([^"']+)["']/i) ??
    html.match(/<meta[^>]+name=["']pubdate["'][^>]+content=["']([^"']+)["']/i) ??
    html.match(/<time[^>]+datetime=["']([^"']+)["']/i);

  const cleanedHtml = html
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<noscript[\s\S]*?<\/noscript>/gi, ' ')
    .replace(/<svg[\s\S]*?<\/svg>/gi, ' ')
    .replace(/<nav[\s\S]*?<\/nav>/gi, ' ')
    .replace(/<footer[\s\S]*?<\/footer>/gi, ' ')
    .replace(/<\/(p|div|h1|h2|h3|h4|li|article|section|blockquote)>/gi, '\n')
    .replace(/<[^>]+>/g, ' ');

  const text = decodeHtmlEntities(cleanedHtml)
    .replace(/[ \t]+/g, ' ')
    .replace(/\n\s*\n+/g, '\n')
    .trim()
    .slice(0, maxChars);

  return {
    title: decodeHtmlEntities((titleMatch?.[1] ?? '').trim()),
    description: decodeHtmlEntities((descMatch?.[1] ?? '').trim()),
    publishedTime: (dateMatch?.[1] ?? '').trim(),
    textContent: text,
  };
}

export interface GroundedCitation {
  url: string;
  title: string;
}

export function extractGroundedCitationsFromSteps(steps: unknown[] | undefined): GroundedCitation[] {
  const byUrl = new Map<string, GroundedCitation>();
  if (!Array.isArray(steps)) return [];

  for (const step of steps) {
    if (!step || typeof step !== 'object') continue;
    const typedStep = step as {
      type?: string;
      content?: Array<{
        type?: string;
        annotations?: Array<{ type?: string; url?: string; title?: string }>;
      }>;
    };
    if (typedStep.type === 'model_output' && Array.isArray(typedStep.content)) {
      for (const block of typedStep.content) {
        if (block?.type === 'text' && Array.isArray(block.annotations)) {
          for (const ann of block.annotations) {
            if (ann?.type === 'url_citation' && typeof ann.url === 'string') {
              try {
                const parsed = new URL(ann.url);
                if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
                  if (!byUrl.has(ann.url)) {
                    byUrl.set(ann.url, {
                      url: ann.url,
                      title: (ann.title || parsed.hostname).trim(),
                    });
                  }
                }
              } catch {
                // Skip invalid URLs
              }
            }
          }
        }
      }
    }
  }

  return Array.from(byUrl.values());
}

export function reconcileGroundedSources(
  modelSources: Array<{
    title?: string;
    url?: string;
    publishedAt?: string;
    publisher?: string;
    relevanceNote?: string;
  }>,
  verifiedCitations: GroundedCitation[],
): GroundedSource[] {
  const citationMap = new Map(verifiedCitations.map((c) => [c.url, c]));
  const result: GroundedSource[] = [];
  const seenUrls = new Set<string>();

  for (const src of modelSources) {
    if (!src.url || seenUrls.has(src.url)) continue;
    // Only keep URLs actually grounded in search citations
    if (citationMap.has(src.url)) {
      seenUrls.add(src.url);
      const cite = citationMap.get(src.url)!;
      result.push({
        title: (src.title && src.title.trim()) || cite.title,
        url: src.url,
        publishedAt: (src.publishedAt && src.publishedAt.trim()) || 'Date not specified',
        publisher: src.publisher?.trim() || new URL(src.url).hostname.replace(/^www\./, ''),
        relevanceNote: src.relevanceNote?.trim(),
      });
    }
  }

  // Append any grounded citations that weren't explicitly mapped yet (up to 12 total)
  for (const cite of verifiedCitations) {
    if (result.length >= 12) break;
    if (!seenUrls.has(cite.url)) {
      seenUrls.add(cite.url);
      result.push({
        title: cite.title || cite.url,
        url: cite.url,
        publishedAt: 'Date not specified',
        publisher: new URL(cite.url).hostname.replace(/^www\./, ''),
      });
    }
  }

  return result;
}
