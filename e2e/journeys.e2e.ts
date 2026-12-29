import { expect, test, type Page } from '@playwright/test';

// The fictional fixtures sit around 16–21 Nov 2026, so the browser clock is pinned there.
const MONDAY = new Date('2026-11-16T03:00:00Z');
const at = async (page: Page, time: Date) => page.clock.install({ time });

for (const [zone, day, time] of [
  ['Asia/Kolkata', '2026-11-20', '8:45 PM'],
  ['America/Los_Angeles', '2026-11-20', '7:15 AM'],
  ['Asia/Tokyo', '2026-11-21', '12:15 AM'],
] as const) {
  test.describe(`Radar in ${zone}`, () => {
    test.use({ timezoneId: zone });
    test('shows the 00:15 JST broadcast on the viewer’s own day and time', async ({ page }) => {
      await at(page, MONDAY);
      await page.goto('/');
      await expect(page.getByText(/^Times in [A-Za-z ]+ Time\.$/)).toBeVisible(); // the browser's zone has taken over, e.g. "India Standard Time"
      await expect(page.locator(`#day-${day}`)).toContainText(time);
      await expect(page.locator(`#day-${day}`)).toContainText('TV in Japan');
    });
  });
}

test.describe('with a fixed timezone', () => {
  test.use({ timezoneId: 'Asia/Kolkata' });

  test('Radar moves a week forward and back', async ({ page }) => {
    await at(page, MONDAY);
    await page.goto('/');
    await page.getByRole('button', { name: 'Next week →' }).click();
    await expect(page.getByRole('heading', { name: 'Radar · Mon 23 – Sun 29' })).toBeVisible();
    await page.getByRole('button', { name: 'Back to this week' }).click();
    await expect(page.getByRole('heading', { name: 'This week’s Radar' })).toBeVisible();
  });

  test('follow from the Radar, survive a reload, see it in My Universe, unfollow', async ({ page }) => {
    await at(page, MONDAY);
    await page.goto('/');
    await page.getByRole('button', { name: 'Follow Starfall Courier' }).first().click();
    await expect(page.getByRole('button', { name: 'Follow Starfall Courier' })).toHaveCount(0); // every copy changed together

    await page.reload();
    await expect(page.getByRole('button', { name: 'Following Starfall Courier' }).first()).toBeVisible();

    await page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'My Universe' }).click();
    await expect(page).toHaveURL(/\/my-universe$/);
    await expect(page.locator('.shelf-grid').getByRole('link', { name: 'Starfall Courier' })).toBeVisible();
    await page.getByRole('button', { name: 'Following Starfall Courier' }).click();
    await expect(page.getByText('You’re not following anything yet.')).toBeVisible();
  });

  test('the header’s Radar opens its own page with the week', async ({ page }) => {
    await at(page, MONDAY);
    await page.goto('/');
    await page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'Radar' }).click();
    await expect(page).toHaveURL(/\/radar$/);
    await expect(page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'Radar' })).toHaveAttribute('aria-current', 'page');
    await expect(page.getByRole('heading', { name: 'This week’s Radar' })).toBeVisible();
    await expect(page.locator('#day-2026-11-20')).toContainText('8:45 PM');
  });

  test('going back after a page has loaded shows the old page, not a loading skeleton', async ({ page }) => {
    await at(page, MONDAY);
    await page.goto('/horizon');
    await page.locator('main a[href^="/anime/"]').first().click();
    await expect(page).toHaveURL(/\/anime\//);
    await expect(page.locator('.skeleton-shell')).toHaveCount(0);
    await page.goBack();
    await expect(page).toHaveURL(/\/horizon$/);
    await page.waitForTimeout(500); // past the skeleton's 150 ms delay
    await expect(page.locator('.skeleton-shell')).toHaveCount(0);
    await expect(page.locator('html')).not.toHaveAttribute('data-navigating');
  });

  test('save a title to a list, find it in My Universe after a reload, move it, back it up and restore it', async ({ page }) => {
    await at(page, MONDAY);
    await page.goto('/anime/starfall-courier');
    await page.getByLabel('List for Starfall Courier').selectOption({ label: 'Completed' });
    await page.reload();
    await expect(page.getByLabel('List for Starfall Courier')).toHaveValue('watched');

    await page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'My Universe' }).click();
    await page.getByRole('button', { name: /^Completed/ }).click();
    await expect(page.getByRole('main').getByRole('link', { name: 'Starfall Courier' })).toBeVisible();

    const download = page.waitForEvent('download');
    await page.getByRole('button', { name: 'Save backup' }).click();
    const file = await (await download).path();

    await page.getByLabel('List for Starfall Courier').selectOption({ label: 'Remove from list' });
    await expect(page.getByText('Anime you have finished.')).toBeVisible();
    await page.locator('#restore-file').setInputFiles(file);
    await expect(page.getByRole('status')).toContainText('Restored');
    await expect(page.getByRole('main').getByRole('link', { name: 'Starfall Courier' })).toBeVisible();
  });

  test('followed releases download as a calendar file with only dated releases', async ({ page }) => {
    await at(page, MONDAY);
    await page.goto('/');
    await page.getByRole('button', { name: 'Follow Starfall Courier' }).first().click();
    await page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'My Universe' }).click();
    const download = page.waitForEvent('download');
    await page.getByRole('button', { name: 'Download all as a calendar file' }).click();
    const file = await download;
    expect(file.suggestedFilename()).toBe('nextsaga-follows.ics');
    const ics = (await import('node:fs')).readFileSync(await file.path(), 'utf8');
    expect(ics.match(/BEGIN:VEVENT/g)).toHaveLength(2);
    expect(ics).toContain('DTSTART:20261120T151500Z');
    await expect(page.getByRole('status').filter({ hasText: 'calendar file' })).toContainText('Saved 2 releases');
  });

  test('a corrupt saved follow list is treated as empty without errors', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.addInitScript(() => localStorage.setItem('nextwatch:follows', '{bad'));
    await at(page, MONDAY);
    await page.goto('/');
    await expect(page.getByRole('button', { name: 'Follow Starfall Courier' }).first()).toBeVisible();
    expect(errors).toEqual([]);
  });

  test('a followed title outside the upcoming feed survives reload with its public label', async ({ page }) => {
    await page.addInitScript(() => {
      localStorage.setItem('nextwatch:follows', JSON.stringify(['tmdb-tv-101']));
      localStorage.setItem('nextwatch:follow-titles', JSON.stringify({ 'tmdb-tv-101': { title: 'Older sample anime', slug: 'tmdb-tv-101' } }));
    });
    await page.goto('/my-universe');
    await page.reload();
    await expect(page.getByRole('main').getByRole('link', { name: 'Older sample anime' })).toHaveAttribute('href', '/anime/tmdb-tv-101');
    await expect(page.getByText('Nothing new announced')).toBeVisible();
    await page.getByRole('button', { name: 'Following Older sample anime' }).click();
    await expect(page.getByText('You’re not following anything yet.')).toBeVisible();
  });

  test('a day chip shows that day only and marks itself current', async ({ page }) => {
    await at(page, MONDAY);
    await page.goto('/');
    const days = page.getByRole('navigation', { name: 'Choose a day' });
    await expect(page.locator('#day-2026-11-16')).toBeVisible();
    await days.getByRole('link', { name: /^Fri 20/ }).click();
    await expect(page.locator('#day-2026-11-20')).toBeVisible();
    await expect(page.locator('#day-2026-11-16')).toBeHidden();
    await expect(days.getByRole('link', { name: /^Fri 20/ })).toHaveAttribute('aria-current', 'true');
  });

  test('a genre on the home page opens Horizon filtered to it', async ({ page }) => {
    await at(page, MONDAY);
    await page.goto('/');
    await page.getByRole('main').getByRole('link', { name: /^Fantasy/ }).click();
    await expect(page).toHaveURL(/\/horizon\?genre=Fantasy$/);
    await expect(page.getByRole('main').getByRole('link', { name: 'Glass Orchard Season 2' })).toBeVisible();
    await expect(page.getByRole('main').getByRole('link', { name: 'Lantern Tide' })).toHaveCount(0);
  });

  test('choosing a season on Horizon shows only it, without moving the page, and keeps the format', async ({ page }) => {
    await at(page, MONDAY);
    await page.goto('/horizon?format=TV');
    const strip = page.getByRole('navigation', { name: 'Filter by season' }).getByRole('link');
    const buckets = page.locator('.horizon-bucket');
    await expect(page.getByText(/until the page finishes loading/)).toHaveCount(0); // the browser's date decides the seasons
    const all = await buckets.count();
    expect(all).toBeGreaterThan(1);
    await strip.last().click();
    await expect(buckets).toHaveCount(1);
    await expect(page).toHaveURL(/format=TV&season=/);
    expect(await page.evaluate(() => scrollY)).toBe(0);
    await expect(strip).toHaveCount(all); // the others stay one click away
    await page.getByRole('link', { name: 'Show all seasons' }).click();
    await expect(buckets).toHaveCount(all);
  });

  test('following a title gives the home page and My Universe their own sections, and News a page with its sources', async ({ page }) => {
    await at(page, MONDAY);
    await page.goto('/');
    await expect(page.getByRole('heading', { name: 'For you', exact: true })).toHaveCount(0); // nobody to personalise for yet
    await expect(page.getByRole('heading', { name: 'From manhwa' })).toHaveCount(0); // none in the sample: no empty row
    await page.addInitScript(() => localStorage.setItem('nextwatch:follows', JSON.stringify(['a-lantern', 'a-starfall'])));
    await page.reload();
    const mine = page.getByRole('region', { name: 'For you', exact: true });
    await expect(mine.getByRole('link', { name: /Lantern Tide/ }).first()).toBeVisible();
    await expect(page.getByRole('heading', { name: 'This week’s Radar' })).toBeVisible(); // what everyone sees stays
    await page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'My Universe' }).click();
    await expect(page.getByRole('heading', { name: 'Upcoming for you' })).toBeVisible();
    await expect(page.getByRole('region', { name: 'News on your titles' })).toContainText('Lantern Tide');
    await page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'News' }).click();
    await expect(page).toHaveURL(/\/news$/);
    const story = page.getByRole('article').filter({ hasText: 'Lantern Tide' }).first();
    await expect(story).toContainText('Reported');
    await expect(story).toContainText('Nextsaga, from');
  });

  test('pin a title to the hero from its page, keep it after a reload, go back to the slideshow', async ({ page }) => {
    await at(page, MONDAY);
    await page.goto('/anime/lantern-tide');
    const pin = page.getByRole('button', { name: /^Pin(ned)? to home page/ });
    await pin.click();
    await expect(pin).toHaveAttribute('aria-pressed', 'true');
    await page.goto('/');
    const hero = page.getByRole('region', { name: 'Your pinned title' });
    await expect(hero.getByRole('heading', { name: 'Lantern Tide' })).toBeVisible();
    await page.reload();
    await expect(hero.getByRole('heading', { name: 'Lantern Tide' })).toBeVisible();
    await hero.getByRole('button', { name: 'Back to the slideshow' }).click();
    await expect(page.getByRole('region', { name: 'Featured upcoming releases' })).toBeVisible();
    await expect(page.getByRole('button', { name: /^Pin .+ to the home page$/ })).toBeFocused();
  });

  test('on a date-only release day the hero says what happens today, not that it is out', async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem('nextsaga:hero-pin', JSON.stringify('a-starfall')));
    await at(page, new Date('2026-11-21T06:00:00Z')); // Nov 21 in India, the day Example Stream lists episode 5
    await page.goto('/');
    await expect(page.getByText('Streams today')).toBeVisible();
    await expect(page.getByText(/time not announced|Release day|out now/i)).toHaveCount(0);
  });

  test('a date with no time shows the days left and whose date it is, never a clock', async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem('nextsaga:hero-pin', JSON.stringify('a-starfall')));
    await at(page, new Date('2026-11-20T16:00:00Z')); // Japan has aired it; next is the India streaming date, Nov 21
    await page.goto('/');
    const hero = page.getByRole('region', { name: 'Your pinned title' });
    await expect(hero.getByText('Tomorrow', { exact: true })).toBeVisible();
    await expect(hero.getByText(/India date · time TBA$/)).toBeVisible();
    await expect(page.getByRole('timer')).toHaveCount(0);
  });

  test('followed shows stand out on the Radar and can be shown alone; listing or pinning a show follows it', async ({ page }) => {
    await at(page, MONDAY);
    await page.goto('/anime/lantern-tide');
    await page.getByRole('combobox', { name: 'List for Lantern Tide' }).selectOption('plan');
    await expect(page.getByRole('button', { name: 'Following Lantern Tide' }).first()).toBeVisible();

    await page.goto('/radar'); // the sample week has one show, Starfall Courier, not followed yet
    const starfall = page.locator('#radar .release-row').filter({ hasText: 'Starfall Courier' });
    await expect(starfall.first()).not.toHaveClass(/followed/);
    await page.getByRole('button', { name: 'My shows only' }).click();
    await expect(page.getByRole('button', { name: 'My shows only' })).toHaveAttribute('aria-pressed', 'true');
    await expect(starfall).toHaveCount(0);

    await page.goto('/anime/starfall-courier');
    await page.getByRole('button', { name: /^Pin(ned)? to home page/ }).click();
    await expect(page.getByRole('button', { name: 'Following Starfall Courier' }).first()).toBeVisible();
    await page.goto('/radar');
    await expect(starfall.first()).toHaveClass(/followed/);
  });

  test('a season-only release runs a full countdown to the start of the season, labelled approximate', async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem('nextsaga:hero-pin', JSON.stringify('a-orchard-2')));
    await at(page, new Date('2026-11-20T06:00:00Z'));
    await page.goto('/');
    await expect(page.getByRole('timer')).toHaveAccessibleName(/^About \d+ days, \d+ hours? and \d+ minutes? to go until Fall 2027 begins\. Only the season is announced\.$/);
    await expect(page.getByText('Approximate · counting to the start of Fall 2027 (October 1), Japan time')).toBeVisible();
    await expect(page.getByText('Only the season is announced, so it can arrive any time in Fall 2027.')).toBeVisible();
  });

  test('the My Universe countdown fits narrow phones, with one-digit and three-digit days', async ({ page }) => {
    await at(page, MONDAY);
    for (const [slug, days] of [['glass-orchard-season-2', /^\d{3}$/], ['starfall-courier', /^\d$/]] as const) { // the sooner release takes over the clock
      await page.goto(`/anime/${slug}`);
      await page.getByRole('button', { name: /^Follow / }).first().click();
      await page.goto('/my-universe');
      await expect(page.locator('.mine-next .cd-digits').first()).toHaveText(days);
      for (const width of [320, 360, 390, 430]) {
        await page.setViewportSize({ width, height: 800 });
        expect(await page.evaluate(() => document.documentElement.scrollWidth), `${slug} at ${width}px`).toBe(width);
      }
    }
  });

  test('Apex counts down to an exact time, then makes no availability claim', async ({ page }) => {
    await at(page, new Date('2026-11-20T15:14:50Z'));
    await page.clock.pauseAt(new Date('2026-11-20T15:14:57Z')); // a slow page load must not run the clock out first
    await page.goto('/');
    await expect(page.getByRole('timer')).toHaveAccessibleName('0 days, 0 hours and 0 minutes to go');
    await page.clock.runFor(5000);
    await expect(page.getByRole('timer')).toHaveCount(0);
    await expect(page.getByText('The scheduled time has passed.')).toBeVisible();
  });

  test('My Universe paginates large lists into 24-item pages', async ({ page }) => {
    await page.addInitScript(() => {
      const lists: Record<string, { shelf: string; title: string; slug: string; addedAt: string }> = {};
      for (let i = 1; i <= 30; i++) {
        lists[`tmdb-tv-${900 + i}`] = { shelf: 'watched', title: `Sample Title ${i}`, slug: `tmdb-tv-${900 + i}`, addedAt: '2026-12-01T00:00:00Z' };
      }
      localStorage.setItem('nextsaga:lists', JSON.stringify(lists));
    });
    await page.goto('/my-universe');
    await page.getByRole('button', { name: /^Completed/ }).click();
    const pager = page.getByRole('navigation', { name: 'Completed pages' });
    await expect(pager).toContainText('1–24 of 30');
    await expect(page.locator('.shelf-grid .shelf-tile')).toHaveCount(24);
    await pager.getByRole('button', { name: 'Next' }).click();
    await expect(pager).toContainText('25–30 of 30');
    await expect(page.locator('.shelf-grid .shelf-tile')).toHaveCount(6);
    await pager.getByRole('button', { name: '1', exact: true }).click();
    await expect(pager).toContainText('1–24 of 30');
  });
});

// Each title page was about 1 MB to build and store on Vercel, and the full schedule rides along with Home, Radar and My
// Universe: prefetching every visible link built hundreds of pages per visit.
test('browsing does not download heavy pages before one is opened', async ({ page }) => {
  const prefetched: string[] = [];
  const heavy = /^\/(anime\/.*|radar|my-universe|)$/; // title pages, and pages carrying the whole schedule; other prefetches are a 2 KB shell
  page.on('request', (r) => { const u = new URL(r.url()); if (u.searchParams.has('_rsc') && heavy.test(u.pathname)) prefetched.push(r.url()); });
  for (const path of ['/', '/horizon']) {
    await page.goto(path);
    await page.evaluate(async () => { for (let y = 0; y < document.body.scrollHeight; y += 600) { scrollTo(0, y); await new Promise((r) => setTimeout(r, 50)); } });
    await page.waitForTimeout(1500);
  }
  expect(prefetched).toEqual([]);
  await page.getByRole('link', { name: 'Lantern Tide' }).first().click();
  await expect(page.getByRole('heading', { name: 'Lantern Tide', level: 1 })).toBeVisible(); // a click still opens it
});

test('the privacy notice shows once, links to the privacy page, and stays closed after a reload', async ({ page }) => {
  await page.goto('/');
  const notice = page.getByRole('complementary', { name: 'Privacy notice' });
  await expect(notice).toContainText('no cookies and no ads');
  await notice.getByRole('button', { name: 'Got it' }).click();
  await expect(notice).toHaveCount(0);
  await page.reload();
  await expect(page.getByRole('heading', { level: 1 })).toHaveCount(1);
  await expect(notice).toHaveCount(0);
  await page.goto('/privacy');
  await expect(page.getByRole('heading', { name: 'Privacy', level: 1 })).toBeVisible();
});

test.describe('without JavaScript', () => {
  test.use({ javaScriptEnabled: false });

  test('Horizon lists titles and the format filter works', async ({ page }) => {
    await page.goto('/horizon');
    await expect(page.getByRole('heading', { name: 'Horizon', level: 1 })).toBeVisible();
    await expect(page.getByRole('link', { name: 'Untitled Kitsune Project' })).toBeVisible();
    await page.goto('/horizon?format=MOVIE');
    await expect(page.getByRole('link', { name: 'Paper Moon Brigade: The Movie' })).toBeVisible();
    await expect(page.getByRole('link', { name: 'Untitled Kitsune Project' })).toHaveCount(0);
  });

  test('header search submits and shows results', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('searchbox', { name: 'Search titles' }).fill('orchard');
    await page.getByRole('searchbox', { name: 'Search titles' }).press('Enter');
    await expect(page).toHaveURL(/\/search\?q=orchard/);
    await expect(page.getByText('2 titles found.')).toBeVisible();
    await expect(page.getByRole('link', { name: 'Glass Orchard Season 2' })).toBeVisible();
    await page.getByRole('navigation', { name: 'Search release filter' }).getByRole('link', { name: 'Upcoming', exact: true }).click();
    await expect(page).toHaveURL(/view=upcoming/);
    await expect(page.getByRole('link', { name: 'Glass Orchard', exact: true })).toHaveCount(0);
    await expect(page.getByRole('link', { name: 'Glass Orchard Season 2', exact: true })).toBeVisible();
    await expect(page.getByText('Fall 2027 · Episode 1')).toBeVisible();
    await page.getByRole('navigation', { name: 'Search release filter' }).getByRole('link', { name: 'All titles', exact: true }).click();
    await expect(page.getByRole('link', { name: 'Glass Orchard', exact: true })).toBeVisible();
  });

  test('title pages show releases, sources and date-change history', async ({ page }) => {
    await page.goto('/anime/lantern-tide');
    await expect(page.getByRole('heading', { name: 'Lantern Tide', level: 1 })).toBeVisible();
    await expect(page.getByText('January 2027 · Episode 1')).toBeVisible();
    await expect(page.getByText(/Previously .*Oct 4/)).toBeVisible();
  });

  test('an unknown address shows the no-channel page with working ways back', async ({ page }) => {
    const response = await page.goto('/this-page-does-not-exist');
    expect(response?.status()).toBe(404);
    await expect(page).toHaveTitle('Not found · Nextsaga');
    await expect(page.getByRole('heading', { name: 'Nothing on this channel', level: 1 })).toBeVisible();
    await page.getByRole('main').getByRole('link', { name: 'Browse Horizon' }).click();
    await expect(page).toHaveURL(/\/horizon$/);
  });
});
