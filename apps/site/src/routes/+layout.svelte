<script lang="ts">
  import { page } from '$app/state';
  import { resolve } from '$app/paths';
  import ThemeSwitch from '#lib/ThemeSwitch.svelte';
  import { CHROME_WEB_STORE, REPO, SITE_URL } from '#lib/paths.ts';
  import preview from '#lib/og.png';
  import '#lib/site.css';
  import favicon from '../../../../packages/extension/public/icons/icon-32.png';
  import rune from '../../../../packages/extension/public/icons/icon-32.png';

  let { data, children } = $props();

  const root = resolve('/');
  const counterPrivacy = 'https://www.goatcounter.com/help/privacy';
  const section = $derived(page.url.pathname.slice(root.length).split('/')[0]);
  // Shown where a link to the site is shared; the address has to be absolute.
  const previewUrl = new URL(preview, SITE_URL).href;
</script>

<svelte:head>
  <link rel="icon" type="image/png" href={favicon} />
  <meta property="og:site_name" content="runespect" />
  <meta property="og:type" content="website" />
  <meta property="og:image" content={previewUrl} />
  <meta property="og:image:width" content="1200" />
  <meta property="og:image:height" content="630" />
  <meta property="og:image:alt" content="runespect: Svelte 5 DevTools, next to the panel" />
  <meta name="twitter:card" content="summary_large_image" />
  <!-- Counts visits without cookies; the numbers are private to the maintainer. -->
  <script
    async
    data-goatcounter="https://runespect.goatcounter.com/count"
    src="https://gc.zgo.at/count.js"
  ></script>
</svelte:head>

<a class="skip" href="#content">Skip to content</a>
<header class="bar">
  <nav class="site" aria-label="Site">
    <a href={root} aria-current={section === '' ? 'page' : undefined}>
      <img src={rune} alt="" width="22" height="22" />runespect
    </a>
    <span class="pages">
      <a href="{root}demo/" data-sveltekit-reload>Demo</a>
      <a href="{root}docs/" aria-current={section === 'docs' ? 'page' : undefined}>Docs</a>
    </span>
    <span class="out">
      <ThemeSwitch />
      <a href={REPO} rel="external" aria-label="GitHub">
        <!-- GitHub's mark, from Primer Octicons (MIT). -->
        <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true">
          <path
            fill="currentColor"
            d="M6.766 11.328c-2.063-.25-3.516-1.734-3.516-3.656 0-.781.281-1.625.75-2.188-.203-.515-.172-1.609.063-2.062.625-.078 1.468.25 1.968.703.594-.187 1.219-.281 1.985-.281.765 0 1.39.094 1.953.265.484-.437 1.344-.765 1.969-.687.218.422.25 1.515.046 2.047.5.593.766 1.39.766 2.203 0 1.922-1.453 3.375-3.547 3.64.531.344.89 1.094.89 1.954v1.625c0 .468.391.734.86.547C13.781 14.359 16 11.53 16 8.03 16 3.61 12.406 0 7.984 0 3.563 0 0 3.61 0 8.031a7.88 7.88 0 0 0 5.172 7.422c.422.156.828-.125.828-.547v-1.25c-.219.094-.5.156-.75.156-1.031 0-1.64-.562-2.078-1.609-.172-.422-.36-.672-.719-.719-.187-.015-.25-.093-.25-.187 0-.188.313-.328.625-.328.453 0 .844.281 1.25.86.313.452.64.655 1.031.655s.641-.14 1-.5c.266-.265.47-.5.657-.656"
          />
        </svg>
      </a>
    </span>
  </nav>
</header>

{@render children()}

<footer class="site">
  <p>
    <a href={REPO} rel="external">GitHub</a> · <a href="{root}docs/">Docs</a> ·
    <a href={CHROME_WEB_STORE} rel="external">Chrome Web Store</a> · MIT licence
  </p>
  <p>
    {#if data.build.unreleased}
      Built from main{#if data.build.commit}
        at <a href="{REPO}/commit/{data.build.commit}" rel="external">{data.build.commit}</a>{/if},
      after runespect
      {data.build.version}
    {:else}
      Built from runespect {data.build.version}{#if data.build.commit}
        · <a href="{REPO}/commit/{data.build.commit}" rel="external">{data.build.commit}</a>{/if}
    {/if}
  </p>
  <p>Visits are counted by <a href={counterPrivacy}>GoatCounter</a>, without cookies.</p>
</footer>
