/**
 * Central project data: single source of truth used by the project list,
 * the Home page's spotlight and selected work, and individual project
 * detail pages.
 */

export interface RepoLink {
  label: string
  url: string
}

/**
 * Product: something built to be used. Research: a study with a question
 * and a write-up. Coursework: class notebooks and exercises.
 */
export type ProjectType = 'product' | 'research' | 'coursework'

/** A report or paper PDF under assets/papers. */
export interface Paper {
  url: string
  /** As printed on the report's cover. */
  title: string
  /** The date on the cover, ISO. */
  date: string
  /** File size, so links can say how big the download is (checked by projects.spec.ts). */
  bytes: number
}

/** What a model was trained on, how it was judged, and where it falls short. */
export interface ModelCard {
  data: string
  model: string
  metric: string
  result: string
  limits: string
  /** When the model last ran, e.g. the final forecast or the report date. */
  lastRun: string
}

export interface Project {
  /** URL slug, used as the :id param in /project/:id */
  id: string
  title: string
  /** Short blurb shown on cards (list page + dashboard featured section) */
  shortDescription: string
  /**
   * Search result text when the blurb is longer than 155 characters; the
   * blurb still goes to link previews.
   */
  seoDescription?: string
  /** Full text shown under Overview on the detail page; a blank line starts a new paragraph. */
  description: string
  tags: string[]
  /**
   * Skills the work used that the tags do not name, spelled as in
   * SKILL_CATEGORIES. The resume page finds a project by its tags and these.
   */
  skills?: string[]
  category: string
  /** Which group the project sits in on the Projects page filter. */
  type: ProjectType
  /** When the work happened, e.g. "Fall 2022" or "2023-present". Shown on cards and the detail page. */
  period?: string
  /**
   * Set when the project was graduate coursework, e.g. "Graduate coursework, UMD (DATA 603)".
   * Rendered as a school badge on the detail page and a school icon on cards, so
   * classwork is never mistaken for professional or production work.
   */
  coursework?: string
  icon: string
  logo?: string
  /** Single GitHub repo link (shown on cards + detail page) */
  github?: string
  /** For projects with multiple repos (shown on detail page only) */
  repoLinks?: RepoLink[]
  /** Live demo / site URL */
  demo?: string
  /** Other places to get the work, such as an app store listing (detail page only) */
  links?: RepoLink[]
  /** The written report, listed on About and linked from the detail page and cards. */
  paper?: Paper
  /** Screenshot shown as the card thumbnail and on the detail page */
  image?: string
  /** Alt text for the image when it is not a screenshot, such as an app icon */
  imageAlt?: string
  /** Architecture diagram rendered in its own section on the detail page */
  architecture?: string
  /** Bullet-point highlights shown on the detail page */
  highlights?: string[]
  /**
   * Honest limitations and takeaways, shown on the detail page below the
   * highlights. Sourced from each project's own report; flaws I know
   * about, not marketing.
   */
  lessons?: string[]
  /** 'complete' is finished work that no longer updates. */
  status?: 'live' | 'complete' | 'in-progress' | 'research' | 'proposal'
  /** Overrides the default badge text for the status, e.g. "Final results". */
  statusLabel?: string
  /**
   * One line on what the work achieved, shown on Home cards and under the
   * opening line of the case study. Real results only.
   */
  outcome?: string
  /** Two to four headline numbers for the case study, from the project's own results. */
  results?: { value: string; label: string }[]
  /** The caveat that belongs next to those numbers. */
  resultsNote?: string
  /** A short model card for ML projects, from the project's own report and results. */
  modelCard?: ModelCard
  /** Shown in Featured and in Home's selected work. */
  featured?: boolean
  /** Listed under Selected projects on the resume page and in the resume PDF. */
  resume?: boolean
  /** What the resume says about the project, when the outcome alone undersells it. */
  resumeLine?: string
  /**
   * The one project Home leads with. Exactly one public entry carries it
   * (projects.spec.ts enforces this), and never the World Cup project.
   */
  spotlight?: boolean
  /**
   * Opt-in identifier for a live-data widget rendered above the Overview
   * section on the detail page. The detail-page component switches on
   * this value to render the matching embed component.
   */
  liveEmbed?: 'world-cup-summary' | 'mri-explorer' | 'empathy-explorer'
  /**
   * Excludes the entry from the exported list, and with it every surface
   * that reads it: the project cards, the Home page sections, and
   * the /project/:id detail page. For work that exists but is not ready
   * to be presented yet; remove the flag to publish it again.
   */
  hidden?: boolean
}

// Definition order only matters WITHIN a period: the exported list below is
// sorted newest-first by period, and the sort is stable, so entries sharing a
// period keep the order they are written in here (main project first, then
// its companion notebooks).
const PROJECT_DEFINITIONS: Project[] = [
  {
    id: 'edgar-signals',
    title: 'EDGAR Fundamentals Signals',
    shortDescription:
      'Point-in-time earnings-surprise signals reconstructed from SEC EDGAR filings across 11 sectors, with walk-forward validation and an honest, weak-but-real result.',
    description:
      "A fundamentals-analytics study that asks whether the earnings surprise disclosed in a 10-Q or 10-K predicts how a stock drifts over the following quarter, the classic post-earnings-announcement drift, rebuilt from free public data. It pulls the SEC EDGAR companyfacts XBRL API for 154 large caps across all 11 sectors, keys every value to its filing date so no feature uses information the market did not yet have, and builds Standardized Unexpected Earnings with a seasonal random walk (no paid analyst estimates). Returns are measured excess of each stock's own sector ETF, evaluation is walk-forward with transaction costs, and a calibrated XGBoost model is benchmarked against honest baselines. Each snapshot is versioned in Postgres and served through the same ingest-and-read pattern as the World Cup engine.",
    tags: ['Python', 'FastAPI', 'PostgreSQL', 'Angular', 'XGBoost', 'Chart.js'],
    category: 'Machine Learning',
    type: 'research',
    period: '2026',
    icon: 'query_stats',
    image: 'assets/projects/edgar-signals.webp',
    repoLinks: [
      { label: 'FastAPI Server', url: 'https://github.com/regmibishal1/ResearchPortfolio-FastAPI' },
      { label: 'Angular UI', url: 'https://github.com/regmibishal1/ResearchPortfolio-UI' },
    ],
    demo: '/stocks',
    status: 'in-progress',
    hidden: true,
    highlights: [
      'Point-in-time feature panel from the EDGAR companyfacts API: every value keyed to its filing date, verified median filing lag 35 days with zero look-ahead',
      'Standardized Unexpected Earnings via a seasonal random walk, reconstructed without any paid analyst estimates, across 154 large caps in all 11 sectors',
      "Returns measured excess of each stock's own SPDR sector ETF, so sector moves are stripped out and no skill scores exactly zero",
      'Walk-forward, expanding-window validation with transaction costs; calibrated XGBoost benchmarked against base-rate, SUE-only, and calibrated-persistence baselines',
      'Per-snapshot versioning in Postgres behind a SELECT-only read role, mirroring the World Cup ingest-and-read architecture',
    ],
    lessons: [
      'The earnings-surprise drift is real but weak (information coefficient about 0.04, t-stat 2.7) and regime-dependent: it works in 2014-2015, 2017, and 2023, and breaks in 2016 and 2022. It is not a standalone strategy',
      'Single-name quarterly return direction is close to a coin flip (AUC about 0.50), and the fundamentals do not change that, which is consistent with market efficiency',
      'Volatility is forecastable, but a calibrated recent-volatility baseline matches the model, so the filing fundamentals add nothing on top. Reporting that honestly, rather than claiming an edge, was the whole point',
      'The universe is current-surviving tickers, so results carry mild survivorship bias, and overlapping 63-day return windows make the cumulative curve illustrative rather than tradable',
    ],
  },
  {
    id: 'world-cup-prediction',
    title: 'World Cup 2026 Prediction Engine',
    shortDescription:
      'Calibrated XGBoost + 2M-simulation Monte Carlo pipeline that forecast the 2026 FIFA World Cup in 34 dated snapshots, with every played match locked into each simulation.',
    seoDescription:
      'Calibrated XGBoost and 2 million Monte Carlo runs forecast the 2026 World Cup in 34 snapshots, graded on all 104 matches: 67.3% of results called.',
    description:
      'End-to-end machine-learning system that forecast the 2026 FIFA World Cup. Built a calibrated XGBoost classifier from about 12,000 international matches since 2014 with positional FIFA-rating features, Elo ratings dating back to 1872, rolling form, and tournament-weighted sample weights. Probabilities are isotonically calibrated and fed into a Monte Carlo simulator that runs 2 million tournaments, bridging classification probabilities to score distributions via a Poisson xG solver.\n\nEach snapshot uses only the results known on its date: every completed match is locked into the simulation, so predictions sharpened as the bracket unfolded. Each snapshot is versioned in Postgres, so the UI shows how the predictions evolved, and a post-tournament wrap-up grades the model against what actually happened.',
    tags: ['Python', 'XGBoost', 'FastAPI', 'PostgreSQL', 'Angular', 'Chart.js'],
    skills: [
      'TypeScript',
      'Scikit-Learn',
      'Pandas',
      'NumPy',
      'Matplotlib',
      'Docker',
      'Classification',
      'Statistics',
    ],
    category: 'Machine Learning',
    type: 'product',
    period: '2026',
    icon: 'sports_soccer',
    image: 'assets/projects/world-cup-results.webp',
    imageAlt:
      'The World Cup dashboard after the final: Spain champion, Argentina runner-up, England third',
    repoLinks: [
      { label: 'FastAPI Server', url: 'https://github.com/regmibishal1/ResearchPortfolio-FastAPI' },
      { label: 'Angular UI', url: 'https://github.com/regmibishal1/ResearchPortfolio-UI' },
    ],
    demo: '/world-cup',
    liveEmbed: 'world-cup-summary',
    status: 'complete',
    highlights: [
      'Calibrated XGBoost multi-class model on win/draw/loss with isotonic probability calibration',
      'Nine features, including Elo difference, squad strength by position, rolling form and a neutral-venue flag',
      '2M Monte Carlo simulations per snapshot, parallelized across CPU cores with optional CuPy GPU acceleration',
      'Poisson xG solver maps 3-class probabilities to realistic scorelines for FIFA group-stage tiebreakers',
      'A snapshot for each of 34 dates: completed matches override Poisson sampling, so predictions sharpened as the bracket unfolded',
      'Per-snapshot versioning in Postgres with isolated read-only schema role for the public read endpoints',
    ],
    statusLabel: 'Final results',
    outcome:
      'Forecast the tournament in 34 dated snapshots from June 11 to the final, then graded against all 104 results.',
    results: [
      { value: 'Spain', label: 'Favorite in the June 11 snapshot (14.8%), and the champion' },
      { value: '67.3%', label: 'Match results called (Elo baseline 66.3%)' },
      { value: '0.868', label: 'Log loss, lower is better (Elo baseline 0.871)' },
      { value: '0.510', label: 'Brier score, lower is better (Elo baseline 0.510)' },
    ],
    resultsNote:
      'The model edged the Elo baseline on accuracy and log loss and tied it on Brier score. Spain led 12 of the 33 snapshots before the final.',
    modelCard: {
      data: 'About 12,000 international matches since 2014 (trained on 2014 to 2021, calibrated on 2022, tested on 2023 onward), with Elo ratings going back to 1872, positional FIFA squad ratings, and rolling form.',
      model:
        'XGBoost win/draw/loss classifier with isotonic calibration, feeding a Poisson scoreline solver and 2 million Monte Carlo runs of the tournament per snapshot.',
      metric:
        'Accuracy, log loss and Brier score on all 104 matches, against an Elo-only baseline.',
      result:
        '67.3% of results called (Elo 66.3%), log loss 0.868 (Elo 0.871), Brier score 0.510 (Elo 0.510).',
      limits:
        'The edge over plain Elo is small, and 104 matches is a small sample to grade a forecaster on. The model ran during the tournament, but the snapshots for June 11 to July 4 were rerun on July 5 with the finished pipeline, and five later ones were run one to three days after their date, each from the results known on its date. Squad ratings come from the FC 24 edition and stayed the same throughout.',
      lastRun: 'July 21, 2026, for the July 19 snapshot.',
    },
    featured: true,
    resume: true,
    resumeLine:
      'XGBoost and 2 million Monte Carlo runs for each of 34 snapshots; called 67.3% of all 104 match results.',
  },
  {
    id: 'showupmd',
    title: 'ShowUpMD: Maryland Civic Engagement App',
    shortDescription:
      'Civic app that carried Maryland voters through the 2026 primary and general election: district lookup, every candidate on the ballot, a ballot builder, a bill tracker, and an AI assistant over real government data.',
    seoDescription:
      'Civic app for Maryland voters through the 2026 primary and general: district lookup, 964 November candidates, a ballot builder and an AI bill assistant.',
    description:
      'Full-stack civic web app that carried Maryland voters through the 2026 election cycle, from the June 23 primary to the November 3 general. Enter an address to see your congressional and state legislative districts, your representatives and how they voted, every candidate on your ballot, and the bills that matter, all in one place.\n\nThe Ballot Builder turns that into a printable personal ballot, 51 ballot question pages were checked word for word against the 24 certified county ballots, and on election night the site showed results from its own State Board scraper, labeled unofficial until the count was certified. "Civvy", the AI assistant, answers plain-English questions about Maryland bills with a RAG pipeline (BGE-M3 embeddings and pgvector) and an open-weight model running on a single self-hosted GPU.\n\nData comes from 11 publishers, five of them government sources (the State Board of Elections, the General Assembly, the Census Bureau, Maryland iMAP and the FEC), refreshed by 27 scheduled jobs. There are no accounts and no cookies; the app counts usage with its own anonymous counters. Built from April to November 2026 across 559 merged pull requests.',
    tags: ['Next.js', 'FastAPI', 'PostgreSQL', 'pgvector', 'AI/RAG', 'Cloudflare'],
    skills: [
      'Python',
      'TypeScript',
      'SQL',
      'Bash',
      'HTML',
      'CSS',
      'React',
      'Cloudflare Pages',
      'Cloudflare Tunnel',
      'Docker',
      'GitHub Actions',
      'Vector Databases',
      'RAG Pipelines',
      'Embedding Models',
      'Prompt Engineering',
      'PyTest',
    ],
    category: 'Full Stack',
    type: 'product',
    period: '2026',
    icon: 'how_to_vote',
    image: 'assets/projects/showupmd-home.webp',
    logo: 'assets/showupmd-logo.svg',
    demo: 'https://showupmd.org',
    status: 'live',
    highlights: [
      'Coverage: 964 candidates on the November ballot (2,331 candidate records for 2026, primary included), all 188 General Assembly members, 26,548 bills across 11 sessions, and 756,222 individual legislator votes on 7,674 roll calls',
      '"Civvy" answers plain-English questions about Maryland bills from 17,499 embedded chunks (BGE-M3 and pgvector), with an open-weight model on one self-hosted GPU; regression suites of 90 tool-routing and 72 answer cases guard every change',
      'Address lookup with state autocomplete and a fallback chain (two Census services, TIGERweb, then state district layers) behind a circuit breaker, added after a Census outage the week before the election',
      'Election Day, from 7 PM the night before to 7 PM on the day: 274 ballots started, 209 printed and 143 completed, 307 questions to Civvy and 12,147 candidate profile opens, while at least 90,946 requests reached the API',
      'Ballot Builder for a printable personal ballot, and 51 ballot question pages (3 statewide, 48 local) checked word for word against all 24 certified county ballots',
      'Election-night results from its own State Board scraper, polled every 2 minutes while the count came in, then a "What changed" view of every seat with a map',
      '27 scheduled jobs keep candidates, campaign finance (state and FEC), bills, votes and legislators current; anything found through web search goes to a human review queue, never straight to the site',
      'Cloudflare Pages Functions build a search-ready head for every page and serve the last good copy when the API is down; the API and Postgres are self-hosted behind Cloudflare',
      'No accounts and no cookies: the app counts usage with anonymous daily counters, and browsers that send Global Privacy Control or Do Not Track are not counted at all',
    ],
    lessons: [
      'Know every quota in the request path. At 12:48 PM on Election Day the site hit the free plan cap of 100,000 Cloudflare Functions requests a day, and for 40 minutes API calls and detail pages returned a 404 until the paid plan went on. The API logged no errors because nothing reached it; an edge health check caught it two minutes in',
      'Public sources move and fail at the worst times. On election night the State Board moved its results to a new host, and the scraper saw nothing until a fix shipped that evening; when a Census outage broke address lookup a week earlier, a fallback built that evening had it working again in under an hour',
      'Small data mismatches have big effects: the app stored "St. Mary\'s County" where state data says "Saint Mary\'s County", so that county\'s results ballot showed 7 of its 21 contests until an audit after the election caught it',
      'Coverage and discovery matter as much as code. A candidate-match quiz was retired because too few candidates had answered the survey it relied on, and in October only 810 pages were indexed because list pages had no plain links to detail pages; a crawlable browse index fixed that',
    ],
    outcome:
      'Live through the 2026 primary and general election. From July to November 19, 632 ballots were started in its Ballot Builder and its AI assistant was asked 1,363 questions.',
    results: [
      { value: '632', label: 'Ballots started in the Ballot Builder, 403 of them printed' },
      { value: '1,363', label: 'Questions asked to Civvy, the AI assistant' },
      { value: '67,310', label: 'Candidate profile opens' },
      { value: '16,698', label: 'Bill page opens, across 2,679 bills' },
    ],
    resultsNote:
      'Counts of anonymous actions from July 2026 to November 19, 2026, not people: one voter can start several ballots or open a profile many times. They are lower bounds, because browsers that send Global Privacy Control or Do Not Track are never counted, and there are no accounts or cookies.',
    featured: true,
    spotlight: true,
    resume: true,
    resumeLine:
      'Sole engineer: Next.js on Cloudflare Pages, self-hosted FastAPI and Postgres, an AI bill assistant, live for the 2026 election.',
  },
  {
    id: 'research-portfolio',
    title: 'Research Portfolio Platform',
    shortDescription:
      'The platform serving this site: an Angular frontend on Cloudflare Pages, plus a Spring Boot sign-in API and a FastAPI data API running in Docker on home hardware.',
    seoDescription:
      'The platform behind this site: Angular on Cloudflare Pages, plus Spring Boot and FastAPI services in Docker on home hardware, with no cloud bill.',
    description:
      'The platform serving the site you are on. The pages are an Angular app, built ahead of time into static files and served by Cloudflare Pages, so reading the site does not depend on a server at home being up.\n\nBehind the pages, a Java Spring Boot API handles sign-in, and a Python FastAPI service holds stored model results and the admin tools. Both run in Docker on home hardware behind a Cloudflare Tunnel, next to a PostgreSQL database that only they can reach, so nothing needs a cloud bill.',
    tags: ['Angular', 'Java Spring Boot', 'Python FastAPI', 'PostgreSQL'],
    skills: [
      'JavaScript',
      'Node.js',
      'TypeScript',
      'SQL',
      'HTML',
      'CSS',
      'Cloudflare',
      'Cloudflare Pages',
      'Cloudflare Tunnel',
      'Docker',
      'GitHub Actions',
      'SQLite',
      'PyTest',
    ],
    category: 'Full Stack',
    type: 'product',
    period: '2023-present',
    icon: 'language',
    image: 'assets/projects/research-portfolio-front.webp',
    imageAlt: 'The home page of this site',
    architecture: 'assets/diagrams/site-architecture-2.svg',
    repoLinks: [
      { label: 'FastAPI Server', url: 'https://github.com/regmibishal1/ResearchPortfolio-FastAPI' },
      { label: 'Angular UI', url: 'https://github.com/regmibishal1/ResearchPortfolio-UI' },
    ],
    status: 'live',
    highlights: [
      'Angular 22 pages prerendered to static files, so projects, posts and the finished World Cup results load without either API',
      'The build fails if the automated accessibility check finds a problem on any page, at desktop or phone width, or if the HTML of a page goes over 25 KB compressed',
      'Spring Boot sign-in with short-lived access tokens and a refresh token that changes on every use, kept in an HttpOnly cookie that page scripts cannot read',
      'Separate read and write database logins: public FastAPI routes get a read-only one, and a test fails if a route that can write accepts anyone but an admin',
      'No ports open to the internet at home: requests come in through a Cloudflare Tunnel, and PostgreSQL is only on the internal Docker network',
      'A deploy script that backs up the database first, keeps the replaced version for a rollback, and fails unless each API it restarts logs that it has started',
      'Structured request logs, with a request ID sent back on every FastAPI response so a single call can be traced',
    ],
    lessons: [
      'Finished data does not need a server. During the tournament the World Cup page read its results from the API at home; once it was over, the snapshots moved into the site as static files, and the page no longer needs the API',
      'Strict sign-in rules need a little slack. Each refresh token worked only once, so a page reload that lost the reply signed the user out; the token just replaced is now accepted once more for a short time',
      'Caches outlive a deploy. Pictures are cached for a week under their file name, so a replaced picture can keep showing the old version; replacements now get a new name',
      'Building pages ahead of time freezes the dates in them too. Years of experience and the footer year are written in at build time, so the site rebuilds itself on the first of every month',
      'Both APIs run on one machine at home with no failover. That is a fair trade for a personal site: if it goes down, sign-in stops working and the pages do not',
    ],
    outcome:
      'Serves this whole site with no cloud bill: Cloudflare Pages up front, two APIs in Docker at home.',
    featured: true,
    resume: true,
    resumeLine:
      'Angular on Cloudflare Pages; Spring Boot and FastAPI in Docker behind a Cloudflare Tunnel; CI on every PR, verified deploys.',
  },
  {
    id: 'multisource-downloader',
    title: 'Multisource Downloader',
    shortDescription:
      'Desktop app and command line that archive posts, videos and photos from eight platforms, recording where each file came from, when, and its SHA-256.',
    description:
      "I built this to help me archive historical events, especially Nepal's 2025 anti-corruption protests, which affected me personally to some extent. Give it a list of links from YouTube, X, Instagram, TikTok, Facebook, Reddit, Google Drive or Bluesky and it saves the posts, videos and photos exactly as each platform served them, with no re-encoding.\n\nEvery run records where each file came from, when it was saved and its SHA-256, and links saved before are never downloaded twice. Verify files re-hashes a run and checks its custody log, and Export package writes a BagIt (RFC 8493) package that archives and lawyers can check with standard tools.\n\nIt runs as a desktop window, with a simple view for one link at a time, or from the command line for long lists, with yt-dlp, gallery-dl and Instaloader doing the downloading. It ships as a Windows app on the Releases page and as a pip install for Windows, macOS and Linux.",
    tags: ['Python', 'yt-dlp', 'Tkinter', 'BagIt', 'CLI'],
    category: 'Tools',
    type: 'product',
    period: '2025-present',
    icon: 'download',
    github: 'https://github.com/regmibishal1/multisource-downloader',
    status: 'live',
    statusLabel: 'Released',
    highlights: [
      'Saves from YouTube, X, Instagram, TikTok, Facebook, Reddit, Google Drive and Bluesky, from any text that contains links: a chat export, an email, notes. Threads links are recognized but cannot be downloaded yet',
      'Every run writes a manifest, SHA256SUMS and an append-only custody log, and links saved in an earlier run are recorded as already saved instead of downloaded again',
      'Files are kept exactly as the platform served them: no repairs, no re-encoding, nothing embedded into the media',
      'Verify files re-hashes a run and checks the custody log; Export package writes a BagIt (RFC 8493) package that any BagIt tool can check',
      'Optional notes for each run (event, where, collected by), with a reminder to leave out names that could put people at risk; exported reports leave account names out by default',
      'A weekly canary runs real downloads on every platform and opens an issue when one breaks',
    ],
    lessons: [
      'Keeping the downloads working is the main ongoing job: the platforms change, and the downloaders have to follow',
      "Most platforms' terms do not allow automated downloading, so the app is meant for public-interest evidence and your own content, and it shows each platform's terms before the first sign-in",
      'Screen readers do not hear status changes in the window (a Tk 8.6 limit), so the command line is the fully accessible way to run it',
    ],
  },
  {
    id: 'durpin',
    title: 'Durpin',
    shortDescription:
      'A disposable camera app for one small group of friends: 27 shots a day, each one comes back face down, and only your friends ever see the ones you share. Now on the App Store.',
    seoDescription:
      'A disposable camera app for small groups of friends: 27 shots a day, each one face down until you turn it over. On the App Store, Android in testing.',
    description:
      "Durpin is a disposable camera for a small group of friends. You get 27 shots a day with no preview, no retakes and no zoom. Each shot comes back face down in your Darkroom; turn it over to share it, keep it private, or toss it. There are no like counts, no strangers and no ads: friends send a heart or a vibe and nobody keeps score, comments stay between friends, and each friend's day is a single card that opens at the shots you have not seen yet.\n\nInvites are a favor rather than a toll: you hold five open invites at a time, and a slot frees up when one is used or expires after a week. The design keeps what made similar apps last, a reveal you cannot skip, and avoids what sank them, growth tricks and the cost of storing everyone's photos. The app is built with Expo and React Native in TypeScript, shoots through VisionCamera and renders its films on the phone, and it talks to a fully self-hosted Supabase backend behind Cloudflare, where Postgres row-level security and server-side checks keep the rules honest.\n\nDurpin 1.0 has been on the iPhone App Store since November 15, 2026, and the Android app is in a Google Play closed test on its way to a public release. It stays invite-only on both: you join through a friend who is already on it. New builds ship about once a week, and every server change is checked against the exact database calls each released build still makes, so an update never breaks an older copy of the app.",
    tags: ['React Native', 'Expo', 'TypeScript', 'Supabase', 'PostgreSQL'],
    skills: [
      'JavaScript',
      'Node.js',
      'GCP',
      'SQL',
      'Bash',
      'Cloudflare',
      'Cloudflare Tunnel',
      'Docker',
      'GitHub Actions',
    ],
    category: 'Mobile',
    type: 'product',
    period: '2026',
    icon: 'photo_camera',
    image: 'assets/projects/durpin-icon.webp',
    imageAlt: 'The Durpin app icon',
    demo: 'https://durpin.app',
    links: [
      { label: 'App Store', url: 'https://apps.apple.com/us/app/durpin/id6821778602' },
      { label: 'Android testing', url: 'https://durpin.app/android' },
    ],
    status: 'live',
    statusLabel: 'On the App Store',
    outcome:
      'Shipped to the iPhone App Store on November 15, 2026; the Android app is in a Google Play closed test.',
    resume: true,
    resumeLine:
      'On the App Store since November 2026: React Native and Expo on self-hosted Supabase, with weekly gated releases.',
    highlights: [
      'The reveal is enforced on the server: shots on your own roll come back face down and friends only ever see the ones you share, so not even a modified app can peek',
      'Rules enforced on the server and hardened after a self-audit: row-level security on every table, tested as a matrix of who can see what, privileged helper functions kept off the public API, rate limits at the gateway, and deletes that really remove the files',
      'Four films, Sunday, Linen, Afterparty and Silver, built from generated 3D LUTs with a guard that keeps skin tones natural and applied the same way to photos (React Native Skia) and to video clips (native Kotlin and Swift); you can switch film any time during the day on the same 27 shots',
      'A VisionCamera-based camera with an ultra-wide lens switch on the front and back where the phone has one, full-resolution photos, tall 9:16 clips of up to 8 seconds, flash in photo and clip modes, and the volume buttons as a shutter',
      'Hearts with a "Liked by" list but no counts, comments with likes and one level of replies, a stories-style viewer that taps through every friend, an activity bell for likes, comments, replies, friend requests and joins, and push notifications',
      'Finding friends without giving up an address book: checking your contacts is your choice, they are hashed on the phone and nothing about them is kept, anyone can turn off being found in Settings, and friends can also connect through a QR friend link or an @username search',
      'Shared rolls that work as a live album for an event, where everyone on the roll sees each shot as it comes in and gets a note when the roll is done, plus a journal that fills itself, a monthly recap and a shot from a year ago today; photos can be exported and truly deleted',
      'A monthly recap video of your shots, cut on the phone with the native encoders, that you can share with friends or keep to yourself',
      "Home screen widgets on Android and iPhone showing a friend's photo from today or how many shots wait in your darkroom, the chosen film shown live in the viewfinder before you shoot, and a face-down print of your own on your birthday",
      'Never lose a shot: photos wait on the phone until they upload. In-app announcements and an update screen that sends each phone to the right store',
      'A release gate for every build: a test sheet run on emulators, simulators and real phones, a secret scan before every publish, and a suite of about 450 server checks before any backend deploy',
      'Old builds keep working: every server change is checked against the database calls each released version still makes, because old copies of an app stay in use for weeks',
      'Fully self-hosted Supabase (Postgres, auth, realtime, storage) on home hardware, reached only through a Cloudflare Tunnel and kept current through rehearsed, timed upgrades with a rollback plan, with self-hosted error tracking, uptime checks and nightly encrypted backups',
    ],
    lessons: [
      'Self-hosting keeps the running cost low, but every server change becomes a careful, scripted migration done one at a time with a written rollback, and that costs real time on each release',
      'Old app versions live on for weeks after an update, so the server has to keep working for them; that one fact shaped the whole release process',
      'Android and iPhone differ in small ways (audio, video decoders, gestures, notifications), and simulators cannot stand in for real phones: push delivery, for one, can only be tested on a device',
      'Google Play requires 12 testers opted in for 14 days in a row before a personal account can publish, which is a real gate for a small invite-only app',
    ],
    featured: true,
  },
  {
    id: 'takeout-organizer',
    title: 'Takeout Organizer',
    shortDescription:
      'Python tool that repairs Google Photos Takeout exports: restores real EXIF metadata from JSON sidecars, de-duplicates by perceptual hash, and organizes everything without ever touching the originals.',
    seoDescription:
      'Python tool that repairs Google Photos Takeout exports: restores EXIF from JSON sidecars and drops duplicates by perceptual hash, never touching originals.',
    description:
      'When you export a Google Photos library with Takeout, the photos arrive stripped of their metadata: capture dates and GPS coordinates are dumped into separate JSON sidecar files with famously inconsistent naming. Takeout Organizer matches each photo to its sidecar, writes the metadata back into the file itself with ExifTool, and rebuilds a clean date-organized library.\n\nA perceptual-hash de-duplication pass catches the same photo across re-compressions, which solves the overlap between a Takeout export and downloaded shared albums, and keeps the best copy of each. Every operation is copy-based and collision-safe: source files are never modified or deleted, which a dedicated source-integrity test enforces. Runs headless as a CLI or with a desktop GUI, resumes interrupted sessions, and has been exercised on a multi-terabyte library.',
    tags: ['Python', 'ExifTool', 'Pillow', 'CLI', 'GitHub Actions'],
    category: 'Tools',
    type: 'product',
    period: '2026',
    icon: 'photo_library',
    github: 'https://github.com/regmibishal1/takeout-organizer',
    status: 'live',
    statusLabel: 'Released',
    highlights: [
      'Writes real EXIF tags (DateTimeOriginal, GPS) via ExifTool rather than only setting filesystem timestamps, the shortcut most Takeout tools take',
      'Handles the awkward Takeout filename patterns: edited variants, duplicate counters, truncated sidecar names, live-photo pairs, and Unicode or case mismatches',
      'Perceptual de-duplication (difference hash) catches the same photo across re-compressions and keeps the best copy: sidecar-backed first, then highest resolution',
      'Shared-album aware: photos without sidecars are kept and dated from embedded EXIF, then de-duplicated against the Takeout export',
      'Source files are never modified or deleted; every run is copy-based and a source-integrity test verifies it',
      'CI on Linux, Windows, and macOS across Python versions, including an end-to-end test that writes and reads back metadata through a real ExifTool binary',
    ],
    lessons: [
      'Perceptual-hash thresholds are a judgment call: tight enough to avoid false merges, loose enough to catch re-compressions. Borderline pairs are flagged in a report for human review instead of being auto-deleted',
      'The Takeout sidecar format is undocumented and inconsistent, so filename matching grew case by case from real exports rather than from any spec',
      'The first version wrote timestamps in UTC, which put photos hours off in local photo apps; it now respects the local system timezone',
      'A difference hash misses semantic duplicates (same scene, different crop or heavy edit), so those remain a manual decision by design',
    ],
  },
  {
    id: 'mri-classification',
    title: 'Classification of MRI Images',
    shortDescription:
      "Compared five ResNet depths on an Alzheimer's brain MRI dataset, with saliency maps to check where each model looks.",
    description:
      "Compared five ResNet depths, pre-trained on ImageNet, on a small public Alzheimer's dataset of brain MRI scans, labeled in four classes from no dementia to moderate dementia. ResNet-50 had the best accuracy and trained most steadily. Saliency maps show where each model looks, including outside the brain for ResNet-34 and ResNet-152. Completed as the final project for a graduate deep learning course (UMD DATA 612), with the full write-up available below.",
    tags: ['Python', 'PyTorch', 'CNN', 'ResNet'],
    skills: ['Deep Learning', 'Classification'],
    category: 'Machine Learning',
    type: 'research',
    period: 'Summer 2023',
    coursework: 'Graduate coursework, UMD (DATA 612)',
    icon: 'psychology',
    image: 'assets/projects/mri-model-results.webp',
    imageAlt:
      'Results explorer with ResNet-50 selected: its scores and a saliency map for each of the four classes',
    paper: {
      url: 'assets/papers/alzheimer-mri-resnet.pdf',
      title:
        "Classification of Magnetic Resonance Imaging (MRI) Images for Stages of Alzheimer's Disease Using Transfer Learning",
      date: '2023-08-14',
      bytes: 7877382,
    },
    status: 'research',
    liveEmbed: 'mri-explorer',
    highlights: [
      'Benchmarked all five ResNet variants (18/34/50/101/152) on the public Hugging Face Alzheimer MRI dataset across four classes',
      'ResNet-50 delivered the best result at 99.06% test accuracy, plus the most stable training of the five variants',
      'Class-averaged saliency maps show where each model looks for each class, and flagged ResNet-34 and ResNet-152 for looking outside the brain',
      'Deeper was not better: ResNet-101 and ResNet-152 did not improve overall accuracy, showing the limits of added capacity on constrained medical data',
    ],
    lessons: [
      'Severe class imbalance: the Moderate Demented class had only 15 test samples versus 634 Non-Demented, so weighted metrics compensate on paper, but the minority-class signal is too thin to trust the headline accuracy for that class',
      'The dataset comes already split and has no patient IDs, so scans of the same person may be in both the training and test sets, which would make the accuracy look better than it would be on new patients',
      "Discrete labels for a continuous disease: Alzheimer's progresses gradually, so forcing four buckets loses information, and a better design uses longitudinal scans from the same patients over time",
      'Without clinical domain expertise, the saliency maps could only show whether a model looks inside the brain, and ResNet-34 and ResNet-152 often did not. Whether the others attend to diagnostically meaningful regions (e.g. atrophy) is unvalidated',
      'Classification reports were not generated for every model during training due to compute cost, so model selection leaned too heavily on test loss alone',
      'The preferred dataset (ADNI) was inaccessible, and the substitute ships no label provenance, so how the stage labels were assigned is unknown. The whole study is a feasibility proof on a limited dataset, not a clinical result',
    ],
    outcome: 'ResNet-50 reached 99.06% test accuracy on a small, imbalanced public dataset.',
    results: [
      { value: '99.06%', label: 'Test accuracy, ResNet-50' },
      { value: '97.22%', label: 'Balanced accuracy, ResNet-50' },
      { value: '1,280', label: 'Test scans across four classes' },
    ],
    resultsNote:
      'Small, imbalanced public dataset (15 of the 1,280 test scans are Moderate); not a clinical result.',
    modelCard: {
      data: 'Public Hugging Face Alzheimer MRI dataset: 5,120 training and 1,280 test scans across four classes, heavily imbalanced.',
      model:
        'ResNet-50 pre-trained on ImageNet and fine-tuned for 30 epochs, the best of five ResNet depths (18 to 152).',
      metric: 'Test accuracy, with balanced accuracy to account for the class imbalance.',
      result: '99.06% test accuracy and 97.22% balanced accuracy.',
      limits:
        'Only 15 Moderate scans in the test set, no patient IDs to rule out one person being in both sets, unknown label provenance, and checkpoints picked on test loss; a feasibility study, not a clinical result.',
      lastRun: 'Summer 2023 (report dated August 14, 2023).',
    },
  },
  {
    id: 'empathy-emotion',
    title: 'Empathy and Emotion Prediction',
    shortDescription:
      'Tested whether speaker and article data help a transformer predict empathy and emotion in conversations, for the WASSA 2023 NLP Shared Task.',
    description:
      'Built multimodal transformer models for the WASSA 2023 Shared Task, predicting empathy, emotional intensity, and emotional polarity in conversational reactions to news articles. The architecture combines transformer text embeddings with non-textual features (the conversation, speaker, article and essay ids) through several fusion strategies: concatenation, MLP-on-categorical, attention, gating, and a weighted sum.\n\nA first round added every id column to the text, in short and unstable runs. The final round trained longer and added only the article id, with a mixed result: it helped slightly for empathy and emotional polarity, and text alone was best for emotional intensity. The report concludes that adding features blindly does not improve the model. Completed as the final project for a graduate NLP course (UMD DATA 641); the full report is available below.',
    tags: ['Python', 'NLP', 'Transformers', 'HuggingFace'],
    skills: ['Deep Learning', 'Regression'],
    category: 'Machine Learning',
    type: 'research',
    period: 'Spring 2023',
    coursework: 'Graduate coursework, UMD (DATA 641)',
    icon: 'forum',
    image: 'assets/projects/empathy-emotion-rounds.webp',
    imageAlt:
      'Results tables of the final round for empathy and emotional polarity, with the best correlation marked',
    paper: {
      url: 'assets/papers/empathy-emotion-wassa.pdf',
      title: 'WASSA 2023 Shared Task, Track 1: Empathy and Emotion Prediction in Conversations',
      date: '2023-05-15',
      bytes: 882737,
    },
    status: 'research',
    liveEmbed: 'empathy-explorer',
    highlights: [
      'Built for the WASSA 2023 Shared Task on empathy detection and emotion classification in news-driven conversation',
      'Multimodal architecture fuses transformer text embeddings with conversation, speaker and article ids via five combining strategies',
      'Predicts continuous empathy, emotional intensity, and emotional polarity scores plus discrete emotion labels',
      'Compared fusion with a text-only baseline on Pearson correlation and three error metrics, across two rounds of experiments',
    ],
    lessons: [
      'The multimodal gain was marginal and inconsistent: no single fusion method won across all three targets, and text-only was actually best for emotional intensity, so "multimodal helps" is not a clean conclusion',
      'Pearson correlation and the error metrics (MSE/RMSE/MAE) did not always move together, so a higher correlation score did not always mean a better model. It taught me to pick the evaluation metric deliberately, not opportunistically',
      'Feature leakage risk in the metadata: columns like speaker_id and essay_id were one-to-one correlated, and the eval set contained unseen article_ids, so the binary-encoding mismatch between train and eval was never fully resolved',
      'Early runs were unstable on local hardware (one eval produced NaN loss). Moving to Colab made the runs far more stable, underlining how much environment stability affects results',
      'The attention and gating fusion strategies underperformed and were dropped after only 3 to 5 epochs. A fair comparison would give every method the same training budget before ruling it out',
    ],
    outcome:
      'No single method won: added features helped slightly on two targets, and text alone was best on the third.',
    results: [
      { value: '0.693', label: 'Empathy, Pearson r with the article id added (text-only 0.692)' },
      {
        value: '0.786',
        label: 'Emotional polarity, Pearson r with the article id added (text-only 0.776)',
      },
      { value: '0.762', label: 'Emotional intensity, Pearson r, text-only (best fusion 0.759)' },
    ],
    resultsNote:
      "From the report's final round: up to 30 epochs, with the article id as the only added feature. The gains are small, 0.001 for empathy and 0.010 for polarity.",
    modelCard: {
      data: 'WASSA 2023 Track 1 conversations about news articles: 8,776 training and 2,400 development speech turns, each scored for empathy, emotional intensity and polarity.',
      model:
        'RoBERTa-base text embeddings concatenated with the article id (Multimodal Toolkit), one regression model per target.',
      metric: 'Pearson correlation, the shared task metric, with MSE, RMSE and MAE alongside.',
      result:
        'Pearson r of 0.693 for empathy and 0.786 for polarity with the article id added, against 0.692 and 0.776 for text alone. Text alone was best for intensity, at 0.762.',
      limits:
        'No fusion method won on every target, the gains are small, and some metadata columns risk leakage. The emotion classifier peaked at a macro F1 of 0.17.',
      lastRun: 'Spring 2023 (report dated May 15, 2023).',
    },
    featured: true,
  },
  {
    id: 'autism-sentiment',
    title: 'Autism Tweet Sentiment Analysis',
    shortDescription:
      'Graduate capstone study design: measuring how autism awareness events shift public sentiment on Twitter, specified end to end from data and methods through ethics, communication, and resourcing.',
    seoDescription:
      'Capstone study design measuring how autism awareness events shift Twitter sentiment, from data and methods to ethics, communication and a costed plan.',
    description:
      'My graduate capstone (UMD DATA 698, Research Methods and Study Designs) produced a complete formal study design for a question the autism community actually has: which awareness events improve public sentiment toward autism, and which do not?\n\nThe design pairs autism-related tweets collected around past awareness events with event timelines and CDC ADDM prevalence data, and specifies the full pipeline: preprocessing, sentiment scoring, a human-labeled validation set to check the sentiment model before trusting it, and the comparative analysis across events.\n\nIt goes beyond the modeling to the parts research proposals usually skip: an ethics, legal, and privacy assessment of social media data, a communication plan for autism organizations and researchers, and a costed resource plan (two data scientists, two data labelers, a graphic designer, and a manager). An earlier course proposal for a Dask + NLTK processing pipeline grew into this design. The study was designed end to end but deliberately not executed.',
    tags: ['Python', 'Dask', 'NLTK', 'Scikit-Learn', 'Research Design'],
    category: 'Data Science',
    type: 'research',
    period: 'Summer 2022',
    coursework: 'Graduate capstone, UMD (DATA 698)',
    icon: 'bar_chart',
    paper: {
      url: 'assets/papers/autism-sentiment-study-design.pdf',
      title: 'Case Study Design: Autism Tweet Sentiment Analysis',
      date: '2022-08-18',
      bytes: 208500,
    },
    status: 'proposal',
    highlights: [
      'Complete 15-page study design carried through the capstone process: business case, synopsis, staged specification drafts, peer review, and final submission',
      'Pairs tweet sentiment around awareness events with event timelines and CDC ADDM prevalence data to measure which event formats move public sentiment',
      'Methodology includes a human-labeled validation step so the sentiment model is checked against people before its outputs are trusted',
      'Dedicated ethics, legal, and privacy analysis for social media data, written before any collection would begin',
      'Resource plan sizes the study honestly as a team effort: data scientists, data labelers, a designer, and a manager, with software and cloud costs',
    ],
    lessons: [
      'This stayed a design because executing it (multi-year tweet collection plus a human-labeling budget for ground truth) was larger than the timeframe allowed, and I chose not to ship a half-built version',
      'Writing the design before any code forced me through the parts I would have skipped as a beginner: validating the sentiment model against human labels, privacy handling, and how results reach the people who would use them',
      'Specifying personnel and costs made it obvious this was a team project, not a solo one; peer review caught gaps I could not see myself',
      'Twitter/X API access and pricing changes since 2022 would materially reshape the data-collection plan, so the design would need revisiting before any real execution',
    ],
  },
  {
    id: 'spacex-launch-analysis',
    title: 'SpaceX Launch and Landing Prediction',
    shortDescription:
      'Classified SpaceX launch and booster-landing outcomes with grid-searched decision trees, kNN, SVM, and random forests, and reported plainly where rare-event class imbalance beat the models.',
    seoDescription:
      'Booster landings were predictable (random forest f1 0.95 on successes); launch failures, with four examples, were not. Trees, kNN and SVM compared.',
    description:
      'Final project for a graduate machine learning course (UMD DATA 603) asking what factors drive the success of SpaceX launches and booster recoveries. Using the launch data SpaceX publishes through its API (204 launches, with rocket, payload, core, and landing details), the project trains and grid-search-tunes four classifiers: decision tree, k-nearest neighbors, support vector machine, and random forest.\n\nLanding prediction worked: the random forest reached an f1 of 0.95 on successes and 0.86 on failures, and its feature importances made physical sense (whether a landing was attempted, payload mass, flight number of the core, landing legs, core reuse). Launch-failure prediction did not work, and the report says so: only four launches in the dataset carried a payload that failed, and no amount of tuning fixes four positive examples.',
    tags: ['Python', 'scikit-learn', 'Pandas', 'GridSearchCV'],
    skills: ['Classification'],
    category: 'Machine Learning',
    type: 'research',
    period: 'Fall 2022',
    coursework: 'Graduate coursework, UMD (DATA 603)',
    icon: 'rocket_launch',
    image: 'assets/projects/spacex-landing-importance.webp',
    imageAlt:
      'Bar chart of random forest feature importance for landing prediction: landing attempted, payload mass, flight number and landing legs rank highest',
    paper: {
      url: 'assets/papers/spacex-launch-landing.pdf',
      title: 'SpaceX Launch and Landing Data Analysis',
      date: '2022-12-19',
      bytes: 418551,
    },
    status: 'research',
    highlights: [
      'Four classifier families (decision tree, kNN, SVM, random forest) tuned with grid-search cross-validation on a common pipeline',
      'Landing models performed well: random forest f1 of 0.95 for success and 0.86 for failure, with recall of 1.0 and 0.75 respectively',
      'Feature importances sanity-checked against physics: landing attempted, payload mass, core flight number, legs, and reuse topped the list',
      'The launch-failure result is reported as a failure: with four positive examples, every model was effectively useless at detecting them',
    ],
    lessons: [
      'Class imbalance with genuinely rare events was the lesson of the project: accuracy looked fine while the models missed the thing that mattered, and 204 rows cannot be tuned out of that hole',
      'The max tree depth was capped to guard against overfitting the tiny dataset, which likely also left some landing performance on the table; small data forces that trade',
      'SpaceX is the only company publishing launch data at this detail, so there was no external dataset to validate against; single-source conclusions stay tentative',
      'This was an early end-to-end ML project, and the durable value was the workflow (clean, tune, compare, interrogate feature importances) rather than the headline scores',
    ],
  },
  {
    id: 'cifar10-representations',
    title: 'Data Representations for Image Classification',
    shortDescription:
      'MATLAB comparison of raw pixels, PCA, kernel PCA, and t-SNE as inputs to a kNN classifier on grayscale CIFAR10: PCA wins on consistency, and none of it rescues the wrong classifier.',
    seoDescription:
      'Raw pixels, PCA, kernel PCA and t-SNE as kNN inputs on grayscale CIFAR10, in MATLAB: PCA wins on consistency, but none rescues the wrong classifier.',
    description:
      'Final project for a graduate data representation course (UMD DATA 604), built entirely in MATLAB: a controlled comparison of what representation you hand a classifier. Grayscale CIFAR10 images are fed to a k-nearest-neighbors classifier four ways: raw pixels, principal component analysis, kernel PCA, and t-SNE embeddings, with the k and training-size choices tuned first on the raw baseline.\n\nPCA finished with the best global accuracy (31.7%), kernel PCA just behind (31.6%), t-SNE at 25.8%, and raw pixels last. The per-class picture was messier: t-SNE won five of the ten classes outright while losing the average, because PCA never had the lowest lows. A companion midterm applied the same PCA-plus-kNN machinery to Fashion MNIST.',
    tags: ['MATLAB', 'PCA', 'Kernel PCA', 't-SNE', 'kNN'],
    skills: ['Classification'],
    category: 'Data Science',
    type: 'research',
    period: 'Spring 2023',
    coursework: 'Graduate coursework, UMD (DATA 604)',
    icon: 'scatter_plot',
    image: 'assets/projects/cifar10-representations.webp',
    paper: {
      url: 'assets/papers/cifar10-representations-knn.pdf',
      title: 'Analysis of Grayscale CIFAR10 Dataset Using Different Data Representations and kNN',
      date: '2023-05-08',
      bytes: 1464279,
    },
    status: 'research',
    highlights: [
      'Same classifier, four representations: raw pixels, PCA, kernel PCA, and t-SNE, compared on both per-class and global accuracy',
      'PCA took the best average accuracy by being consistent rather than by winning classes; t-SNE won the most individual classes while losing the average',
      'Intrinsic-dimensionality estimation and reconstruction checks confirm the reduced bases actually preserve the data before any classification',
      'Written up as a full report with the complete MATLAB appendix, so every figure is reproducible from the code in the paper',
    ],
    lessons: [
      'Roughly 32% accuracy on CIFAR10 is the real headline: kNN on pixel-derived features is the wrong tool for natural images, and no representation choice closes the gap to a convolutional network',
      't-SNE is a visualization method; using its embedding as classifier input misuses it, and the results show exactly the inconsistency you would expect',
      'Kernel PCA needed kernel and parameter tuning that was left on the table, a reminder that a method is only as good as the effort spent fitting it',
      'Converting to grayscale threw away discriminative signal before the comparison even began, a preprocessing decision made for tractability that shaped every downstream number',
    ],
  },
  {
    id: 'climate-snowfall',
    title: 'Climate Change and Snowfall Trends',
    shortDescription:
      'My first real data science project: a three-person team study of temperature and snowfall trends from NOAA station data, from raw API exploration to a decision-tree snow model.',
    seoDescription:
      'My first data science project: a three-person study of NOAA temperature and snowfall trends, from raw API exploration to a decision-tree snow model.',
    description:
      'My first real data science project, built with two classmates in an introductory graduate course (UMD DATA 602). The team worked directly against the NOAA Climate Data API, first mapping its stations, datasets, and data-category endpoints to find stations with long, usable records, then pulling decades of daily temperature and precipitation data for the Baltimore-Washington region.\n\nThe analysis looks for climate-change signals in average, maximum, and minimum temperature trends and in snowfall specifically, and finishes with a decision-tree model of snowfall that only became workable after reframing the target from snowfall amount to a binary snow or no-snow day. Most of the project, honestly, was learning to get real data into a usable state.',
    tags: ['Python', 'Pandas', 'NOAA API', 'Jupyter'],
    skills: ['Classification'],
    category: 'Data Science',
    type: 'research',
    period: 'Fall 2021',
    coursework: 'Graduate coursework, UMD (DATA 602)',
    icon: 'ac_unit',
    image: 'assets/projects/climate-snowfall.webp',
    status: 'research',
    highlights: [
      'Systematic exploration of the NOAA Climate Data API (stations, datasets, and data-category endpoints) to find stations with long, complete records',
      'Decades of daily temperature and precipitation history analyzed for trend, using the BWI airport station as the anchor series',
      'Snowfall modeling reframed from predicting amounts to classifying snow versus no-snow days, which turned an unworkable regression into a usable decision tree',
      'Missing-data strategy chosen per series: dropping rows was fine for temperature questions but corrupted the snowfall record, which needed imputation instead',
    ],
    lessons: [
      'The first real lesson of working with real data: most of the project was acquisition and cleaning, and the modeling at the end was the smallest part',
      'Dropping missing rows is not one decision; it was fine for temperature trends and quietly wrong for snowfall, and noticing the difference took us a while',
      'Predicting snowfall amounts was beyond the data and the team at the time; simplifying the question to snow or no-snow was the difference between nothing and something',
      'Three people passing one notebook around taught version discipline the hard way: the project folder had a Git repo that never received a single commit',
    ],
  },
  {
    id: 'ml-fundamentals-notebooks',
    title: 'Machine Learning Fundamentals, by Hand',
    shortDescription:
      'The notebook series behind the SpaceX project: Bayesian classifiers, logistic regression, PCA with eigenfaces, decision trees, and regression, each worked through from the math down.',
    seoDescription:
      'Notebooks behind the SpaceX project: Bayesian classifiers, logistic regression, PCA eigenfaces, decision trees and regression, worked from the math down.',
    description:
      'The working notebooks from a graduate machine learning course (UMD DATA 603), kept because they are where the fundamentals actually sank in. The series walks through Bayesian classifiers from their decision-theory notation, binary and multiclass logistic regression with confusion matrices, precision, recall, and ROC analysis, decision-tree exercises, and regression on housing data.\n\nThe largest notebook applies PCA to the Labeled Faces in the Wild dataset, building eigenfaces, projecting the faces into the reduced basis, and classifying with kNN, which is the assignment that made dimensionality reduction concrete rather than abstract. These notebooks are coursework, not products, and that is the point: they are the reps that the later projects stand on.',
    tags: ['Python', 'scikit-learn', 'NumPy', 'Jupyter'],
    skills: ['Classification', 'Regression'],
    category: 'Machine Learning',
    type: 'coursework',
    period: 'Fall 2022',
    coursework: 'Graduate coursework, UMD (DATA 603)',
    icon: 'functions',
    image: 'assets/projects/ml-fundamentals-notebooks.webp',
    highlights: [
      'Bayesian classifiers implemented from the notation up, then compared against library versions',
      'Logistic regression notebook covers the full evaluation loop: confusion matrix heatmaps, precision, recall, and ROC curves',
      'PCA on Labeled Faces in the Wild: eigenfaces, projection, reconstruction, and kNN classification in the reduced space',
      'Decision-tree and regression exercises rounding out the classical toolkit before the SpaceX final project applied it',
    ],
    lessons: [
      'Implementing a method before importing it changes what you remember; the Bayes notebooks are why decision boundaries stopped being magic',
      'Evaluating with a confusion matrix first, and accuracy last, became a habit here and paid off immediately on the class-imbalanced SpaceX data',
      'Eigenfaces made obvious what variance explained actually means: the first components encode lighting and pose long before identity',
      'Notebooks written to learn are messy by nature; the discipline of cleaning one up for submission was itself part of the learning',
    ],
  },
  {
    id: 'monte-carlo-notebooks',
    title: 'Monte Carlo and Bayesian Sampling',
    shortDescription:
      'Sampling methods from first principles: inverse-transform and rejection sampling, then MCMC posterior estimation, built and visualized in notebooks before ever touching a library.',
    seoDescription:
      'Sampling from first principles: inverse-transform and rejection sampling, then MCMC posterior estimation, built and plotted before using a library.',
    description:
      'Notebooks from a graduate computational statistics course (UMD DATA 606) covering how random sampling actually works. The core notebook builds up from probability mass and density functions to inverse-transform sampling, then rejection sampling with an explicit envelope function, deriving and plotting each step.\n\nThe homework applies Markov chain Monte Carlo to posterior estimation, running multiple chains and comparing their traces and densities to check convergence by eye. This is the probabilistic footing under the later calibrated-model work: isotonic calibration and Brier scores in the World Cup project trace straight back to these exercises.',
    tags: ['Python', 'NumPy', 'Matplotlib', 'Bayesian Statistics'],
    skills: ['Statistics'],
    category: 'Data Science',
    type: 'coursework',
    period: 'Spring 2022',
    coursework: 'Graduate coursework, UMD (DATA 606)',
    icon: 'casino',
    image: 'assets/projects/monte-carlo-notebooks.webp',
    highlights: [
      'Inverse-transform sampling derived from the quantile function and verified against known distributions',
      'Rejection sampling with an explicit envelope, plotted so the acceptance region is visible rather than implied',
      'MCMC homework estimates posteriors with multiple chains, comparing trace plots and densities for convergence',
      'Every method implemented with NumPy and plotted by hand before any statistical library was allowed to hide the mechanics',
    ],
    lessons: [
      'Watching rejection sampling waste most of its draws when the envelope is loose taught more about efficiency than any formula',
      'Convergence diagnostics started as eyeballing trace plots; knowing what good and bad chains look like still guides how I read samplers today',
      'The gap between a distribution on paper and samples from it in code is where most of my early probability misunderstandings lived',
      'These were homework-scale problems with known answers, which is exactly what made the methods checkable while learning them',
    ],
  },
  {
    id: 'distributed-data-notebooks',
    title: 'First Steps in Distributed Data: Dask and Spark',
    shortDescription:
      'A first contact with distributed tooling: Dask clients, partitioned dataframes over Tesla market and fundamentals data, Spark comparisons, and unit tests written inside the notebook.',
    seoDescription:
      'First steps with distributed tools: Dask clients, partitioned dataframes of Tesla market and fundamentals data, Spark comparisons, in-notebook tests.',
    description:
      'A working notebook from a graduate big data systems course (UMD DATA 605) that was less about the model and entirely about the plumbing. It stands up a local Dask cluster with explicit worker, thread, and memory limits, wraps the connection handling in helper functions, and then, unusually for a notebook, unit-tests those helpers with unittest right between the cells.\n\nTesla price history and fundamentals load through dask.dataframe with lazy evaluation and type conversion, mirroring the same flow discussed for Spark, and a small decision tree at the end closes the train-test loop. The model itself trained on five rows of fundamentals data, which was never the point.',
    tags: ['Python', 'Dask', 'Spark', 'unittest'],
    category: 'Data Science',
    type: 'coursework',
    period: 'Spring 2022',
    coursework: 'Graduate coursework, UMD (DATA 605)',
    icon: 'hub',
    image: 'assets/projects/distributed-data-notebooks.webp',
    highlights: [
      'Local Dask cluster configured with explicit workers, threads per worker, and memory limits rather than defaults',
      'Connection-handling helpers wrapped and unit-tested with unittest inside the notebook itself',
      'Tesla price history and fundamentals loaded through dask.dataframe with lazy evaluation, profiling, and dtype control',
      'A small end-to-end train-test split and decision tree confirm the pipeline runs, deliberately modest in scope',
    ],
    lessons: [
      'Distributed tooling on data that fits in memory adds overhead and nothing else; feeling that firsthand is what made the lesson stick',
      'The decision tree at the end trained on five rows of fundamentals, a reminder that infrastructure exercises and modeling exercises are different assignments',
      'Writing tests inside a notebook felt strange and turned out to be the most durable habit this course left me with',
      'Lazy evaluation surprises you exactly once per mistake; learning when Dask actually computes was half the value of the exercise',
    ],
  },
  {
    id: 'deep-learning-notebooks',
    title: 'PyTorch Notebooks: CNNs and What They Learn',
    shortDescription:
      'The homework behind the Alzheimer project: training CNNs on MNIST, using a frozen ResNet50 as a feature extractor on CIFAR10, and watching t-SNE turn raw pixels into separable clusters.',
    seoDescription:
      'PyTorch notebooks behind the Alzheimer MRI project: CNNs on MNIST, a frozen ResNet50 as a CIFAR10 feature extractor, and t-SNE views of what it learns.',
    description:
      'The PyTorch homework notebooks from a graduate deep learning course (UMD DATA 612), the direct on-ramp to the Alzheimer MRI final project. The MNIST notebooks build the training loop from scratch (data loaders, network definition, optimization, evaluation) and then reload the trained network to visualize its learned embeddings with t-SNE, where the ten digits separate into clean, nearly disjoint clusters.\n\nThe feature-extraction homework freezes a pretrained ResNet50, upsamples CIFAR10 images to fit it, harvests penultimate-layer features for train and test sets, and shows via t-SNE how much structure a network trained on ImageNet already imposes on images it has never seen.',
    tags: ['Python', 'PyTorch', 'ResNet', 't-SNE'],
    skills: ['Deep Learning', 'Classification'],
    category: 'Machine Learning',
    type: 'coursework',
    period: 'Summer 2023',
    coursework: 'Graduate coursework, UMD (DATA 612)',
    icon: 'device_hub',
    image: 'assets/projects/deep-learning-notebooks.webp',
    highlights: [
      'MNIST training loop written out in full: loaders, model, loss, optimizer, and evaluation, with hyperparameters surfaced at the top',
      'Trained-model embeddings visualized with t-SNE, showing the ten digits as cleanly separated clusters',
      'Pretrained ResNet50 used as a frozen feature extractor on upsampled CIFAR10, with penultimate-layer features harvested for both splits',
      'Direct preparation for the Alzheimer MRI final project, where the same transfer-learning pattern carried the result',
    ],
    lessons: [
      'The t-SNE before-and-after is the single most convincing picture of what a network learns: raw pixels are soup, learned features are islands',
      'Transfer learning worked embarrassingly well compared to training from scratch, which reframed how I scope small-data image problems',
      'Upsampling 32-pixel CIFAR images to feed a network built for 224 made the resolution mismatch, and its cost, impossible to ignore',
      'Homework-sized runs taught GPU budgeting: knowing roughly what an epoch costs before launching it is a skill, not trivia',
    ],
  },
  {
    id: 'first-semester-notebooks',
    title: 'First Notebooks: Learning Pandas the Hard Way',
    shortDescription:
      'The very first notebooks of the degree: a class-survey analysis and a Celtics box-score win-loss tree, kept as an honest record of where the learning curve started.',
    seoDescription:
      'The first notebooks of my degree: a class-survey analysis and a Celtics box-score win-loss tree, kept as an honest record of where the learning started.',
    description:
      "The earliest notebooks of the graduate program (UMD DATA 602, first semester), kept unpolished on purpose. The first analyzes a survey of the cohort's interests: reading the CSV, handling missing values, joining tables, and growing a decision tree over interest columns that, in hindsight, mostly memorized 35 classmates.\n\nThe second pulls Boston Celtics box scores and hits real-world data cleaning immediately, non-breaking space characters hiding in both the values and the column names, before fitting a win-loss decision tree on a season of games and reading it against basketball intuition. Neither is a project so much as a record of first contact with pandas, scikit-learn, and messy data.",
    tags: ['Python', 'Pandas', 'scikit-learn', 'Jupyter'],
    category: 'Data Science',
    type: 'coursework',
    period: 'Fall 2021',
    coursework: 'Graduate coursework, UMD (DATA 602)',
    icon: 'school',
    image: 'assets/projects/first-semester-notebooks.webp',
    highlights: [
      'First real pandas work: CSV loading, missing-value handling, joins, and grouped aggregation on the class survey',
      'Celtics box-score cleaning surfaced non-breaking space characters in values and column names, a classic messy-data initiation',
      'Win-loss decision tree over a season of games, sanity-checked against basketball sense (points, rebounds, turnovers)',
      'Kept as-is rather than retrofitted, so the growth between these and the later projects is visible',
    ],
    lessons: [
      'The survey decision tree fit 35 rows perfectly and predicted nothing; it was my first overfit before I knew the word for it',
      'The invisible non-breaking space bug took longer than the modeling and taught the durable lesson that data inspection comes before everything',
      'Small single-season sports data makes every conclusion fragile, and the temptation to narrate noise is strong; resisting it started here',
      'Keeping early work visible is deliberate: the distance between these notebooks and the later projects is the actual portfolio',
    ],
  },
]

/** Representative month for each season, for ordering periods within a year. */
const SEASON_MONTH: Record<string, number> = { Spring: 2, Summer: 6, Fall: 9 }

/**
 * Sortable rank for a period string ("Fall 2022", "2026", "2023-present").
 * Plain years rank mid-year; "-present" ranks late in its start year so an
 * ongoing project sits above that year's finished work.
 */
function periodRank(period?: string): number {
  if (!period) return 0
  const year = Number(period.match(/\d{4}/)?.[0] ?? 0)
  const season = Object.keys(SEASON_MONTH).find((s) => period.startsWith(s))
  const month = season ? SEASON_MONTH[season] : period.includes('present') ? 12 : 6
  return year * 100 + month
}

/**
 * Projects in reverse-chronological order (newest first), with hidden
 * entries excluded. The list page and the Home page both
 * read this, so time order and visibility hold everywhere without any
 * component doing its own sorting or filtering.
 */
export const PROJECTS: Project[] = PROJECT_DEFINITIONS.filter((p) => !p.hidden).sort(
  (a, b) => periodRank(b.period) - periodRank(a.period)
)

/** The project Home leads with, or null if none is flagged (Home then skips the section). */
export const SPOTLIGHT: Project | null = PROJECTS.find((p) => p.spotlight) ?? null

const STATUS_TEXT: Record<NonNullable<Project['status']>, string> = {
  live: 'Live',
  complete: 'Complete',
  'in-progress': 'In progress',
  research: 'Research',
  proposal: 'Research proposal',
}

export const TYPE_LABEL: Record<ProjectType, string> = {
  product: 'Product',
  research: 'Research',
  coursework: 'Coursework',
}

/** The first year in a period like "Fall 2022" or "2023-present". */
export function projectYear(project: Project): number | null {
  const match = project.period?.match(/\d{4}/)
  return match ? Number(match[0]) : null
}

/** Badge text for a project's status, or null when it has none. */
export function statusText(project: Project): string | null {
  if (!project.status) return null
  return project.statusLabel ?? STATUS_TEXT[project.status]
}

/** Projects that come with a written report, newest report first. */
export const PAPERS: (Project & { paper: Paper })[] = PROJECTS.filter(
  (p): p is Project & { paper: Paper } => !!p.paper
).sort((a, b) => b.paper.date.localeCompare(a.paper.date))

/** A download size as people read it, e.g. "7.5 MB" or "204 KB". */
export function fileSize(bytes: number): string {
  const mb = bytes / (1024 * 1024)
  return mb >= 1 ? `${mb.toFixed(1)} MB` : `${Math.round(bytes / 1024)} KB`
}
