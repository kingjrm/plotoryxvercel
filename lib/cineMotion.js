"use client";

const previewCache = new Map();
const inflightRequests = new Map();

export function fetchPreviewData(id, type = "movie") {
  if (!id) return Promise.resolve(null);
  const mediaType = type === "tv" ? "tv" : "movie";
  const key = `${mediaType}:${id}`;

  if (previewCache.has(key)) {
    return Promise.resolve(previewCache.get(key));
  }
  if (inflightRequests.has(key)) {
    return inflightRequests.get(key);
  }

  const req = fetch(`/api/preview?id=${id}&type=${mediaType}`)
    .then((r) => (r.ok ? r.json() : null))
    .then((data) => {
      if (data) previewCache.set(key, data);
      inflightRequests.delete(key);
      return data;
    })
    .catch(() => {
      inflightRequests.delete(key);
      return null;
    });

  inflightRequests.set(key, req);
  return req;
}

export function getCachedPreview(id, type = "movie") {
  const mediaType = type === "tv" ? "tv" : "movie";
  return previewCache.get(`${mediaType}:${id}`) || null;
}

export function triggerMacOpenTransition({
  event,
  element,
  href,
  router,
  imageSrc = "",
  title = "",
  logoUrl = "",
  subtitle = "",
}) {
  if (
    event &&
    (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0)
  ) {
    return false;
  }

  if (event) event.preventDefault();

  // Clear any active hover preview immediately
  window.dispatchEvent(new CustomEvent("plotoryx:hover-clear"));

  const targetEl = element || event?.currentTarget;
  const mediaEl =
    targetEl?.querySelector?.(".movie-card-image, .cw-frame, .top10-card-frame, .col-order-thumb") ||
    targetEl;

  const rect = mediaEl?.getBoundingClientRect?.();

  if (!rect || rect.width <= 0 || rect.height <= 0) {
    router.push(href);
    return true;
  }

  window.dispatchEvent(
    new CustomEvent("plotoryx:mac-open", {
      detail: {
        rect: {
          left: rect.left,
          top: rect.top,
          width: rect.width,
          height: rect.height,
        },
        href,
        imageSrc,
        title,
        logoUrl,
        subtitle,
      },
    })
  );

  setTimeout(() => {
    router.push(href);
  }, 240);

  return true;
}
