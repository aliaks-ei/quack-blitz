import { readFileSync } from 'node:fs'
// Both the offline game and the capture tool open the built shell from disk.
export function inlineShell(folder) {
  let html = readFileSync(folder + '/index.html', 'utf8')
  const asset = (path) => readFileSync(folder + path, 'utf8')
  html = html
    .replace(
      /<script [^>]*src="(\/assets\/[^"]+\.js)"[^>]*><\/script>/g,
      (_, path) => '<script type="module">' + asset(path).replaceAll('</script', '<\\/script') + '</script>'
    )
    .replace(
      /<link [^>]*href="(\/assets\/[^"]+\.css)"[^>]*>/g,
      (_, path) => '<style>' + asset(path) + '</style>'
    )
  if (html.includes('/assets/')) throw Error('Missing inline asset')
  return html
}
