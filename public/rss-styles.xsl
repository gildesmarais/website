<?xml version="1.0" encoding="utf-8"?>
<xsl:stylesheet version="1.0" xmlns:xsl="http://www.w3.org/1999/XSL/Transform">
  <xsl:output method="html" version="1.0" encoding="UTF-8" indent="yes"/>
  <xsl:template match="/">
    <html lang="en">
      <head>
        <meta charset="utf-8"/>
        <meta name="viewport" content="width=device-width, initial-scale=1"/>
        <title><xsl:value-of select="rss/channel/title"/> Feed</title>
        <style>
          /* Ember palette and Plex, served from this origin (CSP: font-src 'self'). Values mirror docs/design-system.md. */
          @font-face { font-family: "IBM Plex Sans"; font-weight: 400; src: url("/fonts/ibm-plex-sans-400.woff2") format("woff2"); font-display: swap; }
          @font-face { font-family: "IBM Plex Sans"; font-weight: 700; src: url("/fonts/ibm-plex-sans-700.woff2") format("woff2"); font-display: swap; }
          @font-face { font-family: "IBM Plex Mono"; font-weight: 400; src: url("/fonts/ibm-plex-mono-400.woff2") format("woff2"); font-display: swap; }
          :root { color-scheme: dark; }
          body {
            margin: 0 auto;
            max-width: 70ch;
            padding: 3rem 1rem;
            background: #0e0c0a;
            color: #f7f0eb;
            font-family: "IBM Plex Sans", system-ui, sans-serif;
            font-size: 1rem;
            line-height: 1.55;
          }
          a { color: #ff8800; }
          a:hover { color: #ffa640; }
          a:focus-visible { outline: 2px solid #ff8800; outline-offset: 2px; }
          ::selection { background: #ff8800; color: #0e0c0a; }
          .info {
            margin: 0 0 3rem;
            padding-bottom: 1rem;
            border-bottom: 1px dashed #2e2621;
            color: #b3a69c;
            font-family: "IBM Plex Mono", ui-monospace, monospace;
            font-size: 0.8125rem;
          }
          .info::before { content: "# "; color: #ff8800; }
          .info strong { font-weight: 400; color: #f7f0eb; }
          h1 {
            margin: 0 0 0.5rem;
            font-size: 2.5rem;
            font-weight: 700;
            line-height: 1.05;
          }
          .description {
            margin: 0 0 3rem;
            color: #b3a69c;
            font-size: 1.125rem;
          }
          .entry {
            padding: 1.5rem 0;
            border-top: 1px dashed #2e2621;
          }
          .entry h2 {
            margin: 0 0 0.25rem;
            font-size: 1.5rem;
            font-weight: 700;
            line-height: 1.2;
          }
          .entry .date {
            margin-bottom: 0.5rem;
            color: #b3a69c;
            font-family: "IBM Plex Mono", ui-monospace, monospace;
            font-size: 0.8125rem;
          }
          .entry p { margin: 0; color: #b3a69c; }
        </style>
      </head>
      <body>
        <p class="info">
          This is the RSS feed for <strong><xsl:value-of select="rss/channel/title"/></strong>.
          Copy this URL into your news reader to subscribe.
        </p>
        <h1><xsl:value-of select="rss/channel/title"/></h1>
        <p class="description"><xsl:value-of select="rss/channel/description"/></p>
        <div class="entries">
          <xsl:for-each select="rss/channel/item">
            <div class="entry">
              <h2>
                <a href="{link}"><xsl:value-of select="title"/></a>
              </h2>
              <div class="date"><xsl:value-of select="pubDate"/></div>
              <p><xsl:value-of select="description"/></p>
            </div>
          </xsl:for-each>
        </div>
      </body>
    </html>
  </xsl:template>
</xsl:stylesheet>
