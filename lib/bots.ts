// Crawlers that walk every title and episode page. ReelTrack is a personal tracker, so they get a
// tiny 403 instead of a full page (each full page also costs AniList/TMDB calls and Render bandwidth).
// Link-preview fetchers stay allowed so shared links still show a card.
const PREVIEW =
  /facebookexternalhit|facebookcatalog|Twitterbot|LinkedInBot|Slackbot|Discordbot|WhatsApp|TelegramBot|SkypeUriPreview|Pinterest|redditbot|Viber|Snapchat|Mastodon|Embedly|Iframely|vkShare|quora link preview|bitlybot|tumblr|Google-PageRenderer/i;
const CRAWLER =
  /bot\b|bot\/|crawl|spider|slurp|scrap|python-requests|python-urllib|aiohttp|httpx|go-http-client|okhttp|java\/|curl\/|wget|headlesschrome|petalbot|bytespider|ahrefs|semrush|mj12|dotbot|dataforseo|gptbot|claudebot|ccbot|amazonbot|applebot|yandex|baidu|sogou|duckduckbot|bingbot|googlebot|google-extended|meta-externalagent|imagesift|perplexity|timpibot|barkrowler|serpstat|seekport/i;

export function isCrawler(ua: string | null): boolean {
  if (!ua) return true; // real browsers always send one
  if (PREVIEW.test(ua)) return false;
  return CRAWLER.test(ua);
}
