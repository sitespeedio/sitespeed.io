export function httpErrors(httpCodes) {
  let data = '';
  for (let code of Object.keys(httpCodes)) {
    if (Number(code) > 399) {
      data += `${code}: ${httpCodes[code]} `;
    }
  }
  return data === '' ? '0' : data;
}

/**
 * The HTTP status of the main document after redirects, from a PageXray
 * page summary. A status of 400 or more means that the test measured an
 * error page.
 */
export function documentStatus(pagexray) {
  if (!pagexray || !pagexray.assets) {
    return;
  }
  const document = pagexray.assets.find(
    asset => asset.url === pagexray.finalUrl
  );
  return document ? document.status : undefined;
}
