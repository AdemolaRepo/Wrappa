import type { AppLanguage } from '../types/quietwrapped';

export const SUPPORTED_LANGUAGES: readonly AppLanguage[] = ['en', 'fr', 'es'] as const;

export const LANGUAGE_STORAGE_KEY = 'wrappa_language';

export const LANGUAGE_META: Record<
  AppLanguage,
  { code: string; name: string; speechLocale: string; promptName: string }
> = {
  en: { code: 'EN', name: 'English', speechLocale: 'en-US', promptName: 'English' },
  fr: { code: 'FR', name: 'Français', speechLocale: 'fr-FR', promptName: 'French (Français)' },
  es: { code: 'ES', name: 'Español', speechLocale: 'es-ES', promptName: 'Spanish (Español)' },
};

export function isSupportedLanguage(value: unknown): value is AppLanguage {
  return value === 'en' || value === 'fr' || value === 'es';
}

export function resolveInitialLanguage(stored: string | null | undefined): AppLanguage {
  if (isSupportedLanguage(stored)) return stored;
  return 'en';
}

export interface TranslationDictionary {
  nav: {
    howItWorks: string;
    tryDemo: string;
    signIn: string;
    signingIn: string;
    saved: string;
    startWrap: string;
    switchToDark: string;
    switchToLight: string;
    languageLabel: string;
  };
  hero: {
    badge: string;
    headline: string;
    subheadline: string;
    primaryCta: string;
    secondaryCta: string;
    trustLocal: string;
    trustNeverStored: string;
    trustFormats: string;
    autoCycling: string;
    pausedOnHover: string;
    proofBadge: string;
  };
  marquee: string[];
  builtFor: {
    heading: string;
    sublabel: string;
    cards: {
      builder: { tag: string; title: string; copy: string; presetLabel: string };
      pm: { tag: string; title: string; copy: string; presetLabel: string };
      designer: { tag: string; title: string; copy: string; presetLabel: string };
      researcher: { tag: string; title: string; copy: string; presetLabel: string };
    };
  };
  intake: {
    workbenchEyebrow: string;
    workbenchHeadline: string;
    artifactsReady: string;
    step01Title: string;
    step01Hint: string;
    addedSuffix: string;
    dropOrUpload: string;
    addMoreFiles: string;
    parsing: string;
    maxReached: string;
    uploadFolder: string;
    unzippingFiles: string;
    scanningFolderFiles: string;
    filesProgressSuffix: string;
    noSupportedArchiveFiles: string;
    uploadNote: string;
    parsedInMemory: string;
    estTokensPrefix: string;
    tokensSuffix: string;
    emptyLedgerLead: string;
    emptyLedgerMiddle: string;
    emptyLedgerTrail: string;
    categories: {
      ai_chats: { name: string; hint: string };
      docs_notes: { name: string; hint: string };
      design_media: { name: string; hint: string };
    };
    step02Title: string;
    wrapScope: string;
    scopes: {
      project: string;
      full_year: string;
      research: string;
    };
    projectLabel: string;
    researchLabel: string;
    projectPlaceholder: string;
    researchPlaceholder: string;
    projectRequiredError: string;
    matchingRankedSuffix: string;
    keywordsHelp: string;
    preferredFormat: string;
    formats: {
      slides: { label: string; detail: string; badge: string };
      social_cards: { label: string; detail: string };
      infographic: { label: string; detail: string };
      video_storyboard: { label: string; detail: string; badge: string };
    };
    contextLinkLabel: string;
    contextLinkPlaceholder: string;
    contextLinkHelp: string;
    privacyNote: string;
    generateWrap: string;
    tryDemo: string;
  };
  interview: {
    badge: string;
    heading: string;
    addedSuffix: string;
    optionalHint: string;
    intro: string;
    introVoiceSuffix: string;
    listening: string;
    q1: string;
    q1Placeholder: string;
    q2: string;
    q2Placeholder: string;
    q3: string;
    q3Placeholder: string;
  };
  loader: {
    bootMessages: string[];
    bootCaption: string;
    synthesisMessages: string[];
    synthesisCaption: string;
    stageTagWrapping: string;
    stageTagInterrupted: string;
    stageNumber: string;
    headingActive: string;
    headingError: string;
    subcopyActive: string;
    step1: string;
    step2: string;
    step3: string;
    itemsSuffix: string;
    done: string;
    failed: string;
    cancel: string;
    retry: string;
    backToWorkbench: string;
    openDemo: string;
  };
  landing: {
    howItWorksEyebrow: string;
    howItWorksSub: string;
    howItWorksHeadline: string;
    step01Badge: string;
    step01Title: string;
    step01Body: string;
    step01Bullets: string[];
    step02Badge: string;
    step02Title: string;
    step02Body: string;
    step02Features: Array<{ title: string; desc: string }>;
    inspectDemo: string;
    faqEyebrow: string;
    faqHeadline: string;
    faqItems: Array<{ q: string; a: string }>;
    closingBadge: string;
    closingHeadline: string;
    closingCta: string;
    footerTagline: string;
    footerDemo: string;
  };
  studio: {
    sampleEdition: string;
    newWrap: string;
    downloadPng: string;
    saving: string;
    exportPdf: string;
    buildingPdf: string;
    copyPost: string;
    postCopied: string;
    saveToCloud: string;
    updateCloudSave: string;
    signInAndSave: string;
    savedToCloud: string;
    giveFeedback: string;
    totalArtifacts: string;
    activeMonths: string;
    estDeepWorkHrs: string;
    peakMonth: string;
    batchDownloadPngs: string;
    exportingAllPngs: string;
    prev: string;
    next: string;
    copyCardText: string;
    cardCopied: string;
    standoutPostTab: string;
    editCardPrefix: string;
    visualSlotPrefix: string;
    visualEmbedded: string;
    visualTextOnly: string;
    swapImage: string;
    hideImage: string;
    addImage: string;
    proofOfWorkPost: string;
    words: string;
    chars: string;
    editableNote: string;
    copiedPost: string;
    resetCard: string;
    cardPolarity: string;
    polarityDark: string;
    polarityLight: string;
    polarityAccent: string;
    contactSheetTitle: string;
    contactSheetSub: string;
    footerBanner: string;
  };
  feedback: {
    badge: string;
    title: string;
    subtitle: string;
    closeAria: string;
    thanksTitle: string;
    closingAuto: string;
    yourRating: string;
    selectStars: string;
    ratingLabels: Record<number, string>;
    notesLabel: string;
    notesPlaceholder: string;
    submit: string;
    sending: string;
    skip: string;
    networkError: string;
    genericError: string;
  };
  savedModal: {
    badge: string;
    title: string;
    signInLead: string;
    signInSub: string;
    signInCta: string;
    loading: string;
    emptyTitle: string;
    emptyBody: string;
    open: string;
    load: string;
    cardsSuffix: string;
  };
}

export const TRANSLATIONS: Record<AppLanguage, TranslationDictionary> = {
  en: {
    nav: {
      howItWorks: 'HOW IT WORKS',
      tryDemo: 'TRY DEMO',
      signIn: 'SIGN IN',
      signingIn: 'SIGNING IN...',
      saved: 'SAVED',
      startWrap: 'START YOUR WRAP',
      switchToDark: 'Switch to dark mode',
      switchToLight: 'Switch to light mode',
      languageLabel: 'Select language',
    },
    hero: {
      badge: 'ANY JOURNEY // ANY FORMAT',
      headline: 'You did the work. Now wrap the story.',
      subheadline:
        'Turn your scattered projects, docs, notes, and AI chats into a sharp, shareable wrap—built for the people who build in silence.',
      primaryCta: 'START YOUR WRAP',
      secondaryCta: 'TRY DEMO',
      trustLocal: 'LOCAL BROWSER PARSE',
      trustNeverStored: 'RAW FILES NEVER STORED',
      trustFormats: 'DECKS, SOCIAL CARDS & INFOGRAPHICS',
      autoCycling: 'AUTO-CYCLING PREVIEW',
      pausedOnHover: 'PAUSED ON HOVER',
      proofBadge: 'PROOF OF WORK',
    },
    marquee: [
      'PROJECTS',
      'NOTES',
      'RESEARCH',
      'DESIGN HANDOFFS',
      'AI CHATS',
      'SCREENSHOTS',
      'YOUR STORY',
    ],
    builtFor: {
      heading: 'BUILT FOR EVERY KIND OF PROOF OF WORK',
      sublabel: 'CLICK A ROLE TO PRE-FILL YOUR WRAP SCOPE',
      cards: {
        builder: {
          tag: '01 // BUILD',
          title: 'Builders & Engineers',
          copy: 'Code logs, PRs, architecture notes, & AI threads.',
          presetLabel: 'PRE-FILL YEAR IN REVIEW',
        },
        pm: {
          tag: '02 // PRODUCT',
          title: 'Product & Strategy',
          copy: 'PRDs, sprint notes, & launch milestones down to MVP.',
          presetLabel: 'PRE-FILL PROJECT WRAP',
        },
        designer: {
          tag: '03 // DESIGN',
          title: 'Designers',
          copy: 'Figma exports, handoff docs, & visual iterations.',
          presetLabel: 'PRE-FILL DESIGN WRAP',
        },
        researcher: {
          tag: '04 // RESEARCH',
          title: 'Researchers & Students',
          copy: 'Thesis drafts, supervisor feedback, & study journeys.',
          presetLabel: 'PRE-FILL RESEARCH JOURNEY',
        },
      },
    },
    intake: {
      workbenchEyebrow: 'WRAPPA JOURNEY WORKBENCH',
      workbenchHeadline: 'Drop any mix of your work.',
      artifactsReady: 'ARTIFACTS READY',
      step01Title: '01. UPLOAD JOURNEY ARTIFACTS',
      step01Hint: 'FILES, .ZIP ARCHIVES, OR FOLDERS (UP TO 6)',
      addedSuffix: 'ADDED',
      dropOrUpload: 'DROP OR UPLOAD',
      addMoreFiles: 'ADD MORE FILES',
      parsing: 'PARSING...',
      maxReached: 'MAX 6 REACHED',
      uploadFolder: 'UPLOAD FOLDER',
      unzippingFiles: 'Unzipping',
      scanningFolderFiles: 'Scanning',
      filesProgressSuffix: 'files...',
      noSupportedArchiveFiles:
        'No supported docs, chats, or images (.md, .txt, .json, .csv, .html, .pdf, .docx, .png, .jpg, .webp) were found after filtering system folders.',
      uploadNote: 'UPLOAD NOTE:',
      parsedInMemory: 'PARSED IN BROWSER MEMORY',
      estTokensPrefix: 'EST. ~',
      tokensSuffix: 'TOKENS',
      emptyLedgerLead:
        'No artifacts loaded yet. Drop docs, notes, screenshots, Figma notes, or AI chats above — or click',
      emptyLedgerMiddle: 'Try Demo',
      emptyLedgerTrail: 'to explore the WRAPPA Studio immediately.',
      categories: {
        ai_chats: {
          name: 'Chats & Threads',
          hint: 'Drop ChatGPT, Claude, Gemini, WhatsApp (.txt), or Slack exports.',
        },
        docs_notes: {
          name: 'Docs & Notes',
          hint: 'PRDs, sprint notes, thesis drafts, Notion or Obsidian exports.',
        },
        design_media: {
          name: 'Design & Media',
          hint: 'Screenshots, Figma export notes, or screen recordings (local metadata).',
        },
      },
      step02Title: '02. WRAP SCOPE, FORMAT & CONTEXT',
      wrapScope: 'WRAP SCOPE',
      scopes: {
        project: 'PROJECT WRAP',
        full_year: 'YEAR IN REVIEW',
        research: 'RESEARCH / SCHOOL',
      },
      projectLabel: 'PROJECT NAME OR FOCUS KEYWORDS',
      researchLabel: 'RESEARCH / THESIS FOCUS (OPTIONAL)',
      projectPlaceholder: 'e.g. Payments v2 Launch, Figma System, MVP',
      researchPlaceholder: 'e.g. Climate NLP Thesis, Chapter 3 Methods',
      projectRequiredError: 'Enter a project name or focus keywords for your Project Wrap.',
      matchingRankedSuffix: 'MATCHING ARTIFACTS RANKED FIRST',
      keywordsHelp:
        'Keywords help prioritize matching docs, notes, and threads before synthesis.',
      preferredFormat: 'PREFERRED OUTPUT FORMAT',
      formats: {
        slides: {
          label: 'SLIDES / DECK',
          detail: 'Interactive deck + PDF export',
          badge: 'DEFAULT',
        },
        social_cards: {
          label: 'SOCIAL CARDS',
          detail: '4:5 high-res PNG prints',
        },
        infographic: {
          label: 'INFOGRAPHIC',
          detail: 'Vertical proof-of-work sheet',
        },
        video_storyboard: {
          label: 'VIDEO STORYBOARD',
          detail: 'Animated sequence preview',
          badge: 'MP4 SOON',
        },
      },
      contextLinkLabel: 'OPTIONAL CONTEXT LINK (LINKEDIN, FIGMA, GITHUB, OR PORTFOLIO)',
      contextLinkPlaceholder: 'https://figma.com/file/... or github.com/you',
      contextLinkHelp: 'Metadata context only — never scraped or fetched.',
      privacyNote:
        'All files are parsed locally in your browser. Raw artifacts are never stored; only compact summaries are sent for synthesis.',
      generateWrap: 'GENERATE WRAP',
      tryDemo: 'TRY DEMO',
    },
    interview: {
      badge: 'TELL US YOUR ROLE',
      heading: '3-QUESTION CHECK-IN',
      addedSuffix: 'ADDED',
      optionalHint: 'OPTIONAL · TYPE OR SPEAK',
      intro:
        'Add quick personal context so your slides and standout post sound unmistakably like you',
      introVoiceSuffix: ' — type or tap the mic to dictate.',
      listening: 'LISTENING...',
      q1: 'What was your exact role in this project?',
      q1Placeholder: 'e.g., Lead PM, Solo Builder, Researcher, Designer',
      q2: 'What are you most proud of shipping or learning?',
      q2Placeholder: 'e.g., Shipped v1 solo in 6 weeks, cut p99 latency by 60%, defended Ch. 3',
      q3: 'Any collaborators, mentors, or links to highlight?',
      q3Placeholder: 'e.g., Built with @maya, advised by Dr. Patel, or key launch links',
    },
    loader: {
      bootMessages: ['// INITIALIZING STUDIO...', '// PREPARING WORKBENCH...'],
      bootCaption: 'WRAPPA STUDIO',
      synthesisMessages: [
        '// READING SOURCES...',
        '// FINDING SIGNAL...',
        '// WRAPPING YOUR JOURNEY...',
        '// TYPESETTING STORY DECK...',
      ],
      synthesisCaption: 'SYNTHESIZING WITH ZERO DATA RETENTION',
      stageTagWrapping: 'WRAPPING STORY',
      stageTagInterrupted: 'INTERRUPTED',
      stageNumber: 'STAGE 02 // WRAPPA',
      headingActive: 'Wrapping your proof of work.',
      headingError: 'Unable to synthesize right now.',
      subcopyActive:
        'Condensed summaries from your uploaded artifacts are being distilled into a 6-card story wrap, infographic view, and ready-to-share post.',
      step1: '01. LOCAL ARTIFACT PARSING & NOISE FILTER',
      step2: '02. DEPTH RANKING & TOKEN BUDGET',
      step3: '03. EDITORIAL SYNTHESIS (ZERO RETENTION)',
      itemsSuffix: 'ITEMS',
      done: 'DONE',
      failed: 'FAILED',
      cancel: 'CANCEL',
      retry: 'RETRY SYNTHESIS',
      backToWorkbench: 'BACK TO WORKBENCH',
      openDemo: 'OPEN DEMO STUDIO',
    },
    landing: {
      howItWorksEyebrow: 'HOW WRAPPA WORKS',
      howItWorksSub: 'ANY ARTIFACTS → SHAREABLE WRAP',
      howItWorksHeadline: 'Raw journey artifacts in. Proof of work out.',
      step01Badge: 'STEP 01 // UNIVERSAL INTAKE',
      step01Title: 'Drop what you already have.',
      step01Body:
        'Everything parses locally in your browser tab. Combine docs, sprint notes, research drafts, Figma handoffs, screenshots, or AI chats into one structured brief.',
      step01Bullets: [
        'Local browser parsing — raw docs, media, and chats stay on your machine',
        'Multi-artifact intake across Docs & Notes, Design & Media, and Chats & Threads',
        'Choose Project Wrap, Year in Review, or Research / School Journey framing',
        'Pick Slides / Deck, Social Cards, Infographic, or Video Storyboard output',
      ],
      step02Badge: 'STEP 02 // WRAP STUDIO',
      step02Title: 'Then, share the story.',
      step02Body:
        'Walk out with a cohesive visual wrap, vertical infographic, animated storyboard preview, and a crisp proof-of-work post ready for LinkedIn, X, or portfolios.',
      step02Features: [
        {
          title: 'Story Deck PDF + Social PNG Cards',
          desc: 'Export a crisp multi-page wrappa-story-deck.pdf or 1080 × 1350 PNG prints.',
        },
        {
          title: 'Infographic & Video Storyboard Views',
          desc: 'Inspect your wrap as a vertical summary or animated beat-by-beat preview.',
        },
        {
          title: 'Ready-to-Copy Standout Post',
          desc: 'Three to four sharp paragraphs celebrating behind-the-scenes craft — zero hashtags.',
        },
        {
          title: 'Dark / Light / Acid Lime Polarity',
          desc: 'Cycle #0A0A0A, #FFFFFF, and #D4FF00 cards or edit any line live inside the Studio.',
        },
      ],
      inspectDemo: 'INSPECT LIVE DEMO STUDIO',
      faqEyebrow: 'QUESTIONS & PRIVACY',
      faqHeadline: 'Built for people who keep receipts private.',
      faqItems: [
        {
          q: 'Do you store my uploaded files or private work?',
          a: 'No. Your docs, notes, screenshots, and chat exports are parsed locally inside your browser tab. Raw files never leave your device, and only compact structured summaries are sent for editorial synthesis with server-side storage disabled.',
        },
        {
          q: 'What journey artifacts can I upload?',
          a: 'Mix and match across three categories: Chats & Threads (ChatGPT, Claude, Gemini, WhatsApp, Slack), Docs & Notes (.md, .txt, .pdf, .docx, Notion/Obsidian), and Design & Media (screenshots .png/.jpg, Figma notes, and video grabs).',
        },
        {
          q: 'Which wrap formats can I generate?',
          a: 'Choose your preferred framing before generating or switch live inside the Studio: Slides / Deck (interactive + PDF export), Social Cards (1080 × 1350 PNG prints), Infographic (vertical summary sheet), or Video Storyboard.',
        },
        {
          q: 'Can I edit my wrap before exporting?',
          a: 'Yes. Every single card in the WRAPPA Studio is live-editable—rewrite headlines, highlight stats, body copy, footers, or flip individual cards between Dark (#0A0A0A), Light (#FFFFFF), and Acid Lime (#D4FF00) polarity before downloading PNGs or a PDF deck.',
        },
      ],
      closingBadge: 'ANY JOURNEY // LOCAL-FIRST SYNTHESIS',
      closingHeadline: '2026 HAS YOUR NAME ON IT.',
      closingCta: 'START MY WRAP',
      footerTagline: 'UNIVERSAL JOURNEY-TO-WRAP STUDIO',
      footerDemo: 'DEMO STUDIO',
    },
    studio: {
      sampleEdition: 'SAMPLE EDITION',
      newWrap: 'NEW WRAP',
      downloadPng: 'DOWNLOAD PNG',
      saving: 'SAVING...',
      exportPdf: 'EXPORT PDF DECK',
      buildingPdf: 'BUILDING PDF...',
      copyPost: 'COPY STANDOUT POST',
      postCopied: 'POST COPIED',
      saveToCloud: 'SAVE TO CLOUD',
      updateCloudSave: 'UPDATE CLOUD SAVE',
      signInAndSave: 'SIGN IN & SAVE',
      savedToCloud: 'SAVED TO CLOUD',
      giveFeedback: 'GIVE FEEDBACK',
      totalArtifacts: 'TOTAL ARTIFACTS',
      activeMonths: 'ACTIVE MONTHS',
      estDeepWorkHrs: 'EST. DEEP WORK HRS',
      peakMonth: 'PEAK MONTH',
      batchDownloadPngs: 'BATCH DOWNLOAD ALL PNGS',
      exportingAllPngs: 'EXPORTING ALL PNGS...',
      prev: 'PREV',
      next: 'NEXT',
      copyCardText: 'COPY CARD TEXT',
      cardCopied: 'CARD COPIED',
      standoutPostTab: 'STANDOUT POST',
      editCardPrefix: 'EDIT CARD',
      visualSlotPrefix: 'VISUAL SLOT:',
      visualEmbedded: 'EMBEDDED',
      visualTextOnly: 'TEXT ONLY',
      swapImage: 'SWAP IMAGE',
      hideImage: 'HIDE IMAGE',
      addImage: 'ADD IMAGE',
      proofOfWorkPost: 'PROOF-OF-WORK POST',
      words: 'WORDS',
      chars: 'CHARS',
      editableNote: 'Editable directly above. Zero hashtags, crisp tone.',
      copiedPost: 'COPIED POST',
      resetCard: 'RESET CARD',
      cardPolarity: 'CARD POLARITY',
      polarityDark: 'DARK',
      polarityLight: 'LIGHT',
      polarityAccent: 'ACID LIME',
      contactSheetTitle: 'FULL STORY DECK CONTACT SHEET',
      contactSheetSub: 'SELECT ANY CARD TO INSPECT, EDIT, OR EXPORT',
      footerBanner: 'WRAPPA STUDIO // ALL EXPORTS RENDERED LOCALLY',
    },
    feedback: {
      badge: 'POST-WRAP CHECK-IN',
      title: 'How was your WRAPPA?',
      subtitle: 'Quick 10-second check to help shape the next version.',
      closeAria: 'Close feedback modal',
      thanksTitle: 'Thanks for the feedback! ✓',
      closingAuto: 'CLOSING AUTOMATICALLY...',
      yourRating: 'YOUR RATING',
      selectStars: 'SELECT 1 TO 5 STARS',
      ratingLabels: {
        1: '1 · Needs work',
        2: '2 · Could be sharper',
        3: '3 · Solid start',
        4: '4 · Really sharp',
        5: '5 · Loved it',
      },
      notesLabel: 'NOTES (OPTIONAL)',
      notesPlaceholder:
        'What worked well, or which upload type or format (like video or Figma) should we prioritize next?',
      submit: 'SUBMIT FEEDBACK',
      sending: 'SENDING...',
      skip: 'Skip for now',
      networkError: 'Network error sending feedback. Please try again.',
      genericError: 'Could not send feedback right now. Please try again.',
    },
    savedModal: {
      badge: 'CLOUD LIBRARY',
      title: 'Saved Wraps',
      signInLead: 'Sign in with Google to save and revisit your wraps across sessions.',
      signInSub: 'Your raw upload files and screenshots always stay strictly local in your browser.',
      signInCta: 'SIGN IN WITH GOOGLE',
      loading: 'LOADING YOUR SAVED WRAPS...',
      emptyTitle: 'No saved wraps yet.',
      emptyBody: 'Generate a wrap (or open the Demo Studio) and click SAVE TO CLOUD to store it here.',
      open: 'OPEN',
      load: 'LOAD',
      cardsSuffix: 'CARDS',
    },
  },

  fr: {
    nav: {
      howItWorks: 'FONCTIONNEMENT',
      tryDemo: 'VOIR LA DÉMO',
      signIn: 'CONNEXION',
      signingIn: 'CONNEXION...',
      saved: 'ARCHIVES',
      startWrap: 'CRÉER MON WRAP',
      switchToDark: 'Passer en mode sombre',
      switchToLight: 'Passer en mode clair',
      languageLabel: 'Choisir la langue',
    },
    hero: {
      badge: 'TOUT PARCOURS // TOUT FORMAT',
      headline: "Tu as fait le boulot. Maintenant, raconte l'histoire.",
      subheadline:
        "Transforme tes projets, docs, notes et fils d'IA en un wrap net et partageable — pensé pour ceux qui construisent en silence.",
      primaryCta: 'CRÉER MON WRAP',
      secondaryCta: 'VOIR LA DÉMO',
      trustLocal: 'ANALYSE LOCALE',
      trustNeverStored: 'FICHIERS JAMAIS STOCKÉS',
      trustFormats: 'DECKS, CARTES SOCIALES & INFOGRAPHIES',
      autoCycling: 'APERÇU AUTO',
      pausedOnHover: 'EN PAUSE AU SURVOL',
      proofBadge: 'PREUVE DE TRAVAIL',
    },
    marquee: [
      'PROJETS',
      'NOTES',
      'RECHERCHE',
      'HANDOFFS DESIGN',
      'FILS IA',
      'CAPTURES',
      'TON RÉCIT',
    ],
    builtFor: {
      heading: 'CONÇU POUR CHAQUE PREUVE DE TRAVAIL',
      sublabel: 'CLIQUE UN PROFIL POUR PRÉ-REMPLIR TON CADRE',
      cards: {
        builder: {
          tag: '01 // BUILD',
          title: 'Builders & Ingénieurs',
          copy: 'Journaux de code, PRs, notes techniques & fils IA.',
          presetLabel: 'PRÉ-REMPLIR BILAN ANNUEL',
        },
        pm: {
          tag: '02 // PRODUIT',
          title: 'Produit & Stratégie',
          copy: 'PRDs, notes de sprint & jalons jusqu’au MVP.',
          presetLabel: 'PRÉ-REMPLIR WRAP PROJET',
        },
        designer: {
          tag: '03 // DESIGN',
          title: 'Designers',
          copy: 'Exports Figma, handoffs & itérations visuelles.',
          presetLabel: 'PRÉ-REMPLIR WRAP DESIGN',
        },
        researcher: {
          tag: '04 // RECHERCHE',
          title: 'Chercheurs & Étudiants',
          copy: 'Brouillons de thèse, retours & parcours académiques.',
          presetLabel: 'PRÉ-REMPLIR RECHERCHE',
        },
      },
    },
    intake: {
      workbenchEyebrow: 'ATELIER WRAPPA',
      workbenchHeadline: "Dépose n'importe quel mix de ton travail.",
      artifactsReady: 'ARTEFACTS PRÊTS',
      step01Title: '01. IMPORTER TES ARTEFACTS',
      step01Hint: "FICHIERS, ARCHIVES .ZIP OU DOSSIERS (JUSQU'À 6)",
      addedSuffix: 'AJOUTÉ(S)',
      dropOrUpload: 'DÉPOSER / IMPORTER',
      addMoreFiles: 'AJOUTER DES FICHIERS',
      parsing: 'ANALYSE...',
      maxReached: 'MAX 6 ATTEINT',
      uploadFolder: 'IMPORTER DOSSIER',
      unzippingFiles: 'Décompression de',
      scanningFolderFiles: 'Analyse de',
      filesProgressSuffix: 'fichiers...',
      noSupportedArchiveFiles:
        'Aucun fichier pris en charge (.md, .txt, .json, .csv, .html, .pdf, .docx, .png, .jpg, .webp) trouvé après filtrage des dossiers système.',
      uploadNote: 'NOTE IMPORT :',
      parsedInMemory: 'ANALYSÉ EN MÉMOIRE LOCALE',
      estTokensPrefix: 'EST. ~',
      tokensSuffix: 'TOKENS',
      emptyLedgerLead:
        'Aucun fichier chargé. Dépose docs, notes, captures ou fils ci-dessus — ou clique sur',
      emptyLedgerMiddle: 'Voir la démo',
      emptyLedgerTrail: 'pour ouvrir le Studio WRAPPA.',
      categories: {
        ai_chats: {
          name: 'Chats & Fils',
          hint: 'Exports ChatGPT, Claude, Gemini, WhatsApp (.txt) ou Slack.',
        },
        docs_notes: {
          name: 'Docs & Notes',
          hint: 'PRDs, notes de sprint, thèses, exports Notion ou Obsidian.',
        },
        design_media: {
          name: 'Design & Médias',
          hint: 'Captures, notes Figma ou enregistrements (métadonnées locales).',
        },
      },
      step02Title: '02. CADRE, FORMAT & CONTEXTE',
      wrapScope: 'CADRE DU WRAP',
      scopes: {
        project: 'WRAP PROJET',
        full_year: 'BILAN ANNUEL',
        research: 'RECHERCHE / ÉTUDES',
      },
      projectLabel: 'NOM DU PROJET OU MOTS-CLÉS',
      researchLabel: 'SUJET DE RECHERCHE / THÈSE (OPTIONNEL)',
      projectPlaceholder: 'ex. Lancement Paiements v2, Design System, MVP',
      researchPlaceholder: 'ex. Thèse NLP Climat, Chapitre 3 Méthodes',
      projectRequiredError: 'Indique un nom de projet ou des mots-clés pour ton Wrap Projet.',
      matchingRankedSuffix: 'ARTEFACTS CIBLÉS PRIORISÉS',
      keywordsHelp:
        'Les mots-clés mettent en avant les docs, notes et fils les plus pertinents.',
      preferredFormat: 'FORMAT DE SORTIE',
      formats: {
        slides: {
          label: 'SLIDES / DECK',
          detail: 'Deck interactif + export PDF',
          badge: 'DÉFAUT',
        },
        social_cards: {
          label: 'CARTES SOCIALES',
          detail: 'Tirages PNG haute déf. 4:5',
        },
        infographic: {
          label: 'INFOGRAPHIE',
          detail: 'Synthèse verticale preuve de travail',
        },
        video_storyboard: {
          label: 'STORYBOARD VIDÉO',
          detail: 'Aperçu séquencé animé',
          badge: 'MP4 BIENTÔT',
        },
      },
      contextLinkLabel: 'LIEN DE CONTEXTE OPTIONNEL (LINKEDIN, FIGMA, GITHUB, PORTFOLIO)',
      contextLinkPlaceholder: 'https://figma.com/file/... ou github.com/toi',
      contextLinkHelp: 'Contexte uniquement — jamais aspiré ni scanné.',
      privacyNote:
        'Tout est analysé localement dans ton navigateur. Tes fichiers bruts ne sont jamais stockés ; seuls des résumés compacts partent à la synthèse.',
      generateWrap: 'GÉNÉRER MON WRAP',
      tryDemo: 'VOIR LA DÉMO',
    },
    interview: {
      badge: 'TON RÔLE EXACT',
      heading: 'CHECK-IN EN 3 QUESTIONS',
      addedSuffix: 'REMPLIE(S)',
      optionalHint: 'OPTIONNEL · ÉCRIS OU DICTE',
      intro:
        'Ajoute un peu de contexte pour que tes slides et ton post portent vraiment ta voix',
      introVoiceSuffix: ' — écris ou clique le micro pour dicter.',
      listening: 'ÉCOUTE EN COURS...',
      q1: 'Quel était ton rôle exact sur ce projet ?',
      q1Placeholder: 'ex. Lead PM, Solo Builder, Chercheur, Designer',
      q2: 'De quoi es-tu le plus fier d’avoir livré ou appris ?',
      q2Placeholder: 'ex. MVP livré seul en 6 semaines, latence -60%, soutenance validée',
      q3: 'Des collaborateurs, mentors ou liens à citer ?',
      q3Placeholder: 'ex. Construit avec @maya, supervisé par Dr. Martin, lien de démo',
    },
    loader: {
      bootMessages: ['// INITIALISATION DU STUDIO...', '// PRÉPARATION DE L’ATELIER...'],
      bootCaption: 'STUDIO WRAPPA',
      synthesisMessages: [
        '// LECTURE DES SOURCES...',
        '// EXTRACTION DU SIGNAL...',
        '// MISE EN FORME DU RÉCIT...',
        '// COMPOSITION DU DECK...',
      ],
      synthesisCaption: 'SYNTHÈSE SANS RÉTENTION DE DONNÉES',
      stageTagWrapping: 'MISE EN RÉCIT',
      stageTagInterrupted: 'INTERROMPU',
      stageNumber: 'ÉTAPE 02 // WRAPPA',
      headingActive: 'On emballe ta preuve de travail.',
      headingError: 'Impossible de synthétiser pour l’instant.',
      subcopyActive:
        'Les résumés condensés de tes fichiers prennent forme en deck 6 cartes, infographie verticale et post prêt à publier.',
      step1: '01. PARSING LOCAL & FILTRE DE BRUIT',
      step2: '02. CLASSEMENT & BUDGET TOKENS',
      step3: '03. SYNTHÈSE ÉDITORIALE (ZÉRO RÉTENTION)',
      itemsSuffix: 'ÉLÉMENTS',
      done: 'OK',
      failed: 'ÉCHEC',
      cancel: 'ANNULER',
      retry: 'RELANCER',
      backToWorkbench: 'RETOUR ATELIER',
      openDemo: 'OUVRIR LA DÉMO',
    },
    landing: {
      howItWorksEyebrow: 'COMMENT ÇA MARCHE',
      howItWorksSub: 'ARTEFACTS BRUTS → WRAP PARTAGEABLE',
      howItWorksHeadline: 'Tes traces brutes en entrée. Ta preuve de travail en sortie.',
      step01Badge: 'ÉTAPE 01 // COLLECTE UNIVERSELLE',
      step01Title: 'Dépose ce que tu as déjà.',
      step01Body:
        'Tout est traité localement dans ton onglet. Combine docs, notes de sprint, recherches, handoffs Figma, captures ou fils IA en un brief clair.',
      step01Bullets: [
        'Parsing local — tes fichiers bruts restent strictement sur ton appareil',
        'Multi-sources : Docs & Notes, Design & Médias, Chats & Fils',
        'Choisis ton angle : Wrap Projet, Bilan Annuel ou Parcours Recherche',
        'Décline en Slides PDF, Cartes Sociales, Infographie ou Storyboard',
      ],
      step02Badge: 'ÉTAPE 02 // STUDIO WRAP',
      step02Title: "Puis, partage l'histoire.",
      step02Body:
        'Repars avec un deck éditorial cohérent, une infographie verticale, un storyboard animé et un post net pour LinkedIn, X ou ton portfolio.',
      step02Features: [
        {
          title: 'Deck PDF + Cartes PNG Sociales',
          desc: 'Exporte un wrappa-story-deck.pdf propre ou des cartes PNG 1080 × 1350.',
        },
        {
          title: 'Vues Infographie & Storyboard Vidéo',
          desc: 'Parcours ton récit en fiche verticale ou séquence animée scène par scène.',
        },
        {
          title: 'Post Prêt à Publier',
          desc: '3 à 4 paragraphes précis sur le vrai travail en coulisses — zéro hashtag.',
        },
        {
          title: 'Polarités Noir / Blanc / Citron Acide',
          desc: 'Alterne #0A0A0A, #FFFFFF et #D4FF00 ou édite chaque ligne en direct.',
        },
      ],
      inspectDemo: 'EXPLORER LE STUDIO DÉMO',
      faqEyebrow: 'QUESTIONS & CONFIDENTIALITÉ',
      faqHeadline: 'Pensé pour ceux qui gardent leurs coulisses privées.',
      faqItems: [
        {
          q: 'Stockez-vous mes fichiers ou mon travail privé ?',
          a: 'Non. Docs, notes, captures et chats sont analysés localement dans ton navigateur. Aucun fichier brut ne quitte ta machine ; seuls des résumés structurés sont envoyés à la synthèse sans stockage serveur.',
        },
        {
          q: 'Quels types de fichiers puis-je importer ?',
          a: 'Combine librement trois catégories : Chats & Fils (ChatGPT, Claude, Gemini, WhatsApp, Slack), Docs & Notes (.md, .txt, .pdf, .docx, Notion/Obsidian) et Design & Médias (captures .png/.jpg, notes Figma, extraits vidéo).',
        },
        {
          q: 'Quels formats de wrap puis-je exporter ?',
          a: 'Choisis avant génération ou bascule en direct dans le Studio : Slides / Deck (interactif + PDF), Cartes Sociales (PNG 1080 × 1350), Infographie verticale ou Storyboard Vidéo.',
        },
        {
          q: 'Puis-je modifier mon wrap avant export ?',
          a: 'Oui. Chaque carte est éditable en direct : titres, chiffres clés, textes, pied de page, images embarquées et polarité Noir / Blanc / Citron Acide avant export PNG ou PDF.',
        },
      ],
      closingBadge: 'TOUT PARCOURS // SYNTHÈSE LOCALE',
      closingHeadline: '2026 PORTE TA SIGNATURE.',
      closingCta: 'LANCER MON WRAP',
      footerTagline: 'STUDIO UNIVERSEL DE PREUVE DE TRAVAIL',
      footerDemo: 'STUDIO DÉMO',
    },
    studio: {
      sampleEdition: 'ÉDITION DÉMO',
      newWrap: 'NOUVEAU WRAP',
      downloadPng: 'TÉLÉCHARGER PNG',
      saving: 'EXPORT...',
      exportPdf: 'EXPORTER DECK PDF',
      buildingPdf: 'CRÉATION PDF...',
      copyPost: 'COPIER LE POST',
      postCopied: 'POST COPIÉ',
      saveToCloud: 'SAUVEGARDER',
      updateCloudSave: 'METTRE À JOUR',
      signInAndSave: 'CONNEXION & SAUV.',
      savedToCloud: 'SAUVEGARDÉ',
      giveFeedback: 'DONNER UN AVIS',
      totalArtifacts: 'ARTEFACTS TOTAUX',
      activeMonths: 'MOIS ACTIFS',
      estDeepWorkHrs: 'HEURES DEEP WORK',
      peakMonth: 'MOIS PIC',
      batchDownloadPngs: 'TÉLÉCHARGER TOUS LES PNG',
      exportingAllPngs: 'EXPORT DE TOUS LES PNG...',
      prev: 'PRÉC.',
      next: 'SUIV.',
      copyCardText: 'COPIER LE TEXTE',
      cardCopied: 'TEXTE COPIÉ',
      standoutPostTab: 'POST ÉDITORIAL',
      editCardPrefix: 'ÉDITER CARTE',
      visualSlotPrefix: 'VISUEL :',
      visualEmbedded: 'INTÉGRÉ',
      visualTextOnly: 'TEXTE SEUL',
      swapImage: 'CHANGER',
      hideImage: 'MASQUER',
      addImage: 'AJOUTER IMAGE',
      proofOfWorkPost: 'POST PREUVE DE TRAVAIL',
      words: 'MOTS',
      chars: 'CAR.',
      editableNote: 'Éditable directement ci-dessus. Zéro hashtag, ton juste.',
      copiedPost: 'POST COPIÉ',
      resetCard: 'RÉINITIALISER',
      cardPolarity: 'POLARITÉ DE LA CARTE',
      polarityDark: 'NOIR',
      polarityLight: 'CLAIR',
      polarityAccent: 'CITRON ACIDE',
      contactSheetTitle: 'PLANCHE CONTACT DU DECK',
      contactSheetSub: 'CLIQUE UNE CARTE POUR L’ÉDITER OU L’EXPORTER',
      footerBanner: 'STUDIO WRAPPA // EXPORTS GÉNÉRÉS LOCALEMENT',
    },
    feedback: {
      badge: 'RETOUR POST-WRAP',
      title: 'Ton avis sur WRAPPA ?',
      subtitle: '10 secondes pour affûter la prochaine version.',
      closeAria: 'Fermer la fenêtre de retour',
      thanksTitle: 'Merci pour ton retour ! ✓',
      closingAuto: 'FERMETURE AUTOMATIQUE...',
      yourRating: 'TA NOTE',
      selectStars: 'CHOISIS DE 1 À 5 ÉTOILES',
      ratingLabels: {
        1: '1 · À retravailler',
        2: '2 · Peut être plus net',
        3: '3 · Bonne base',
        4: '4 · Très affûté',
        5: '5 · Excellent',
      },
      notesLabel: 'REMARQUES (OPTIONNEL)',
      notesPlaceholder:
        'Ce qui a bien fonctionné, ou quel format (vidéo, Figma...) prioriser ensuite ?',
      submit: 'ENVOYER MON AVIS',
      sending: 'ENVOI...',
      skip: 'Passer pour l’instant',
      networkError: 'Erreur réseau lors de l’envoi. Réessaie.',
      genericError: 'Impossible d’envoyer ton avis pour le moment.',
    },
    savedModal: {
      badge: 'BIBLIOTHÈQUE CLOUD',
      title: 'Wraps sauvegardés',
      signInLead: 'Connecte-toi avec Google pour retrouver tes wraps sur tous tes appareils.',
      signInSub: 'Tes fichiers bruts et captures restent toujours strictement locaux.',
      signInCta: 'CONTINUER AVEC GOOGLE',
      loading: 'CHARGEMENT DE TES WRAPS...',
      emptyTitle: 'Aucun wrap sauvegardé.',
      emptyBody: 'Génère un wrap (ou ouvre la Démo) puis clique SAUVEGARDER pour l’archiver ici.',
      open: 'OUVERT',
      load: 'CHARGER',
      cardsSuffix: 'CARTES',
    },
  },

  es: {
    nav: {
      howItWorks: 'CÓMO FUNCIONA',
      tryDemo: 'VER DEMO',
      signIn: 'ACCEDER',
      signingIn: 'ENTRANDO...',
      saved: 'ARCHIVO',
      startWrap: 'CREAR MI WRAP',
      switchToDark: 'Cambiar a modo oscuro',
      switchToLight: 'Cambiar a modo claro',
      languageLabel: 'Elegir idioma',
    },
    hero: {
      badge: 'CUALQUIER PROCESO // TODO FORMATO',
      headline: 'Hiciste el trabajo. Ahora envuelve la historia.',
      subheadline:
        'Convierte tus proyectos, docs, notas y chats de IA en un wrap preciso y compartible—hecho para quienes construyen en silencio.',
      primaryCta: 'CREAR MI WRAP',
      secondaryCta: 'VER DEMO',
      trustLocal: 'PROCESO EN TU NAVEGADOR',
      trustNeverStored: 'ARCHIVOS NUNCA GUARDADOS',
      trustFormats: 'DECKS, TARJETAS E INFOGRAFÍAS',
      autoCycling: 'VISTA AUTOMÁTICA',
      pausedOnHover: 'PAUSADO AL PASAR',
      proofBadge: 'PRUEBA DE TRABAJO',
    },
    marquee: [
      'PROYECTOS',
      'NOTAS',
      'INVESTIGACIÓN',
      'HANDOFFS DE DISEÑO',
      'CHATS IA',
      'CAPTURAS',
      'TU HISTORIA',
    ],
    builtFor: {
      heading: 'HECHO PARA TODO TIPO DE PRUEBA DE TRABAJO',
      sublabel: 'ELIGE UN PERFIL PARA PRECONFIGURAR TU WRAP',
      cards: {
        builder: {
          tag: '01 // BUILD',
          title: 'Builders e Ingenieros',
          copy: 'Logs de código, PRs, notas técnicas e hilos de IA.',
          presetLabel: 'PRECONFIGURAR RESUMEN ANUAL',
        },
        pm: {
          tag: '02 // PRODUCTO',
          title: 'Producto y Estrategia',
          copy: 'PRDs, notas de sprint e hitos hasta el MVP.',
          presetLabel: 'PRECONFIGURAR WRAP PROYECTO',
        },
        designer: {
          tag: '03 // DISEÑO',
          title: 'Diseñadores',
          copy: 'Exports de Figma, handoffs e iteraciones visuales.',
          presetLabel: 'PRECONFIGURAR WRAP DISEÑO',
        },
        researcher: {
          tag: '04 // ESTUDIO',
          title: 'Investigadores y Estudiantes',
          copy: 'Borradores de tesis, feedback y rutas de estudio.',
          presetLabel: 'PRECONFIGURAR INVESTIGACIÓN',
        },
      },
    },
    intake: {
      workbenchEyebrow: 'MESA DE TRABAJO WRAPPA',
      workbenchHeadline: 'Suelta cualquier mezcla de tu trabajo.',
      artifactsReady: 'ARTEFACTOS LISTOS',
      step01Title: '01. SUBE TUS ARTEFACTOS',
      step01Hint: 'ARCHIVOS, .ZIP O CARPETAS (HASTA 6)',
      addedSuffix: 'AÑADIDO(S)',
      dropOrUpload: 'SOLTAR / SUBIR',
      addMoreFiles: 'AÑADIR MÁS ARCHIVOS',
      parsing: 'ANALIZANDO...',
      maxReached: 'MÁXIMO 6',
      uploadFolder: 'SUBIR CARPETA',
      unzippingFiles: 'Descomprimiendo',
      scanningFolderFiles: 'Escaneando',
      filesProgressSuffix: 'archivos...',
      noSupportedArchiveFiles:
        'No se encontraron archivos compatibles (.md, .txt, .json, .csv, .html, .pdf, .docx, .png, .jpg, .webp) tras filtrar carpetas del sistema.',
      uploadNote: 'NOTA DE SUBIDA:',
      parsedInMemory: 'ANALIZADO EN MEMORIA LOCAL',
      estTokensPrefix: 'EST. ~',
      tokensSuffix: 'TOKENS',
      emptyLedgerLead:
        'Sin archivos aún. Suelta docs, notas, capturas o chats arriba — o pulsa',
      emptyLedgerMiddle: 'Ver demo',
      emptyLedgerTrail: 'para explorar el Estudio WRAPPA al instante.',
      categories: {
        ai_chats: {
          name: 'Chats e Hilos',
          hint: 'Exports de ChatGPT, Claude, Gemini, WhatsApp (.txt) o Slack.',
        },
        docs_notes: {
          name: 'Docs y Notas',
          hint: 'PRDs, notas de sprint, tesis, exports de Notion u Obsidian.',
        },
        design_media: {
          name: 'Diseño y Media',
          hint: 'Capturas, notas de Figma o grabaciones (metadatos locales).',
        },
      },
      step02Title: '02. ENFOQUE, FORMATO Y CONTEXTO',
      wrapScope: 'ENFOQUE DEL WRAP',
      scopes: {
        project: 'WRAP PROYECTO',
        full_year: 'AÑO EN RESUMEN',
        research: 'TESIS / ESTUDIO',
      },
      projectLabel: 'NOMBRE DEL PROYECTO O PALABRAS CLAVE',
      researchLabel: 'TEMA DE INVESTIGACIÓN / TESIS (OPCIONAL)',
      projectPlaceholder: 'ej. Lanzamiento Pagos v2, Sistema Figma, MVP',
      researchPlaceholder: 'ej. Tesis NLP Clima, Capítulo 3 Métodos',
      projectRequiredError: 'Escribe un nombre de proyecto o palabras clave para tu Wrap.',
      matchingRankedSuffix: 'ARTEFACTOS CLAVE PRIORIZADOS',
      keywordsHelp:
        'Las palabras clave priorizan los docs, notas e hilos más relevantes.',
      preferredFormat: 'FORMATO DE SALIDA',
      formats: {
        slides: {
          label: 'SLIDES / DECK',
          detail: 'Deck interactivo + PDF',
          badge: 'BASE',
        },
        social_cards: {
          label: 'TARJETAS SOCIALES',
          detail: 'Láminas PNG 4:5 en alta res.',
        },
        infographic: {
          label: 'INFOGRAFÍA',
          detail: 'Hoja vertical de prueba de trabajo',
        },
        video_storyboard: {
          label: 'STORYBOARD VIDEO',
          detail: 'Secuencia animada previa',
          badge: 'MP4 PRONTO',
        },
      },
      contextLinkLabel: 'ENLACE OPCIONAL (LINKEDIN, FIGMA, GITHUB O PORTFOLIO)',
      contextLinkPlaceholder: 'https://figma.com/file/... o github.com/tu',
      contextLinkHelp: 'Solo referencia de contexto — nunca rastreado ni abierto.',
      privacyNote:
        'Todo se analiza localmente en tu navegador. Nunca guardamos archivos brutos; solo se envían resúmenes compactos para la síntesis.',
      generateWrap: 'GENERAR WRAP',
      tryDemo: 'VER DEMO',
    },
    interview: {
      badge: 'CUÉNTANOS TU ROL',
      heading: 'CHECK-IN DE 3 PREGUNTAS',
      addedSuffix: 'AÑADIDA(S)',
      optionalHint: 'OPCIONAL · ESCRIBE O DICTA',
      intro:
        'Añade contexto personal para que tus slides y tu post suenen exactamente a ti',
      introVoiceSuffix: ' — escribe o pulsa el micro para dictar.',
      listening: 'ESCUCHANDO...',
      q1: '¿Cuál fue tu rol exacto en este proyecto?',
      q1Placeholder: 'ej., Lead PM, Solo Builder, Investigador, Diseñador',
      q2: '¿Qué logro o aprendizaje te enorgullece más?',
      q2Placeholder: 'ej., Lancé v1 solo en 6 semanas, bajé latencia 60%, defendí Cap. 3',
      q3: '¿Colaboradores, mentores o enlaces que destacar?',
      q3Placeholder: 'ej., Hecho con @maya, mentoría de Dra. Ruiz o enlace de lanzamiento',
    },
    loader: {
      bootMessages: ['// INICIANDO ESTUDIO...', '// PREPARANDO MESA...'],
      bootCaption: 'ESTUDIO WRAPPA',
      synthesisMessages: [
        '// LEYENDO FUENTES...',
        '// DETECTANDO SEÑAL...',
        '// ENVOLVIENDO TU HISTORIA...',
        '// MAQUETANDO TU DECK...',
      ],
      synthesisCaption: 'SÍNTESIS SIN RETENCIÓN DE DATOS',
      stageTagWrapping: 'ARMANDO HISTORIA',
      stageTagInterrupted: 'INTERRUMPIDO',
      stageNumber: 'FASE 02 // WRAPPA',
      headingActive: 'Envolviendo tu prueba de trabajo.',
      headingError: 'No pudimos sintetizar ahora mismo.',
      subcopyActive:
        'Destilando resúmenes compactos de tus archivos en un deck de 6 tarjetas, infografía vertical y post listo para publicar.',
      step1: '01. PARSEO LOCAL Y FILTRO DE RUIDO',
      step2: '02. RANKING DE PROFUNDIDAD Y TOKENS',
      step3: '03. SÍNTESIS EDITORIAL (CERO RETENCIÓN)',
      itemsSuffix: 'ÍTEMS',
      done: 'LISTO',
      failed: 'ERROR',
      cancel: 'CANCELAR',
      retry: 'REINTENTAR',
      backToWorkbench: 'VOLVER A LA MESA',
      openDemo: 'ABRIR DEMO',
    },
    landing: {
      howItWorksEyebrow: 'CÓMO FUNCIONA WRAPPA',
      howItWorksSub: 'ARCHIVOS BRUTOS → WRAP COMPARTIBLE',
      howItWorksHeadline: 'Entran archivos en bruto. Sale prueba de trabajo.',
      step01Badge: 'PASO 01 // ENTRADA UNIVERSAL',
      step01Title: 'Suelta lo que ya tienes.',
      step01Body:
        'Todo se procesa en tu navegador. Combina docs, notas de sprint, borradores, handoffs de Figma, capturas o chats de IA en un brief claro.',
      step01Bullets: [
        'Análisis local — tus archivos originales nunca salen de tu equipo',
        'Multi-fuente: Docs y Notas, Diseño y Media, Chats e Hilos',
        'Elige enfoque: Wrap Proyecto, Año en Resumen o Tesis / Estudio',
        'Exporta en Slides PDF, Tarjetas Sociales, Infografía o Storyboard',
      ],
      step02Badge: 'PASO 02 // ESTUDIO WRAP',
      step02Title: 'Luego, comparte la historia.',
      step02Body:
        'Sal con un deck visual sólido, una infografía vertical, storyboard animado y un post afilado para LinkedIn, X o tu portfolio.',
      step02Features: [
        {
          title: 'Deck PDF + Tarjetas PNG Sociales',
          desc: 'Exporta wrappa-story-deck.pdf multipágina o láminas PNG de 1080 × 1350.',
        },
        {
          title: 'Vistas Infografía y Storyboard',
          desc: 'Revisa tu wrap en formato vertical o secuencia animada paso a paso.',
        },
        {
          title: 'Post Listo para Publicar',
          desc: '3 o 4 párrafos claros celebrando el trabajo real detrás — cero hashtags.',
        },
        {
          title: 'Polaridad Oscuro / Claro / Lima Ácido',
          desc: 'Alterna tarjetas #0A0A0A, #FFFFFF y #D4FF00 o edita cada línea en vivo.',
        },
      ],
      inspectDemo: 'VER ESTUDIO DEMO EN VIVO',
      faqEyebrow: 'PREGUNTAS Y PRIVACIDAD',
      faqHeadline: 'Hecho para quienes cuidan su archivo privado.',
      faqItems: [
        {
          q: '¿Guardan mis archivos o mi trabajo privado?',
          a: 'No. Tus docs, notas, capturas y chats se analizan localmente en tu navegador. Los archivos brutos nunca salen de tu equipo; solo se envían resúmenes compactos sin almacenamiento en servidor.',
        },
        {
          q: '¿Qué artefactos puedo subir?',
          a: 'Combina tres categorías: Chats e Hilos (ChatGPT, Claude, Gemini, WhatsApp, Slack), Docs y Notas (.md, .txt, .pdf, .docx, Notion/Obsidian) y Diseño y Media (capturas .png/.jpg, notas Figma y clips).',
        },
        {
          q: '¿Qué formatos de wrap puedo generar?',
          a: 'Elige antes de generar o cambia en vivo dentro del Estudio: Slides / Deck (interactivo + PDF), Tarjetas Sociales (PNG 1080 × 1350), Infografía vertical o Storyboard Video.',
        },
        {
          q: '¿Puedo editar mi wrap antes de exportar?',
          a: 'Sí. Cada tarjeta es editable en vivo: titulares, cifras, textos, pies, imágenes y polaridad Oscuro / Claro / Lima Ácido antes de descargar PNGs o tu PDF.',
        },
      ],
      closingBadge: 'CUALQUIER PROCESO // SÍNTESIS LOCAL',
      closingHeadline: '2026 LLEVA TU FIRMA.',
      closingCta: 'CREAR MI WRAP',
      footerTagline: 'ESTUDIO UNIVERSAL DE PRUEBA DE TRABAJO',
      footerDemo: 'ESTUDIO DEMO',
    },
    studio: {
      sampleEdition: 'EDICIÓN DEMO',
      newWrap: 'NUEVO WRAP',
      downloadPng: 'DESCARGAR PNG',
      saving: 'GUARDANDO...',
      exportPdf: 'EXPORTAR PDF',
      buildingPdf: 'CREANDO PDF...',
      copyPost: 'COPIAR POST',
      postCopied: 'POST COPIADO',
      saveToCloud: 'GUARDAR EN NUBE',
      updateCloudSave: 'ACTUALIZAR NUBE',
      signInAndSave: 'ACCEDER Y GUARDAR',
      savedToCloud: 'GUARDADO',
      giveFeedback: 'DAR OPINIÓN',
      totalArtifacts: 'ARTEFACTOS',
      activeMonths: 'MESES ACTIVOS',
      estDeepWorkHrs: 'HORAS DEEP WORK',
      peakMonth: 'MES PICO',
      batchDownloadPngs: 'DESCARGAR TODOS LOS PNG',
      exportingAllPngs: 'EXPORTANDO PNGS...',
      prev: 'ANT.',
      next: 'SIG.',
      copyCardText: 'COPIAR TEXTO',
      cardCopied: 'TEXTO COPIADO',
      standoutPostTab: 'POST DESTACADO',
      editCardPrefix: 'EDITAR TARJETA',
      visualSlotPrefix: 'VISUAL:',
      visualEmbedded: 'INTEGRADA',
      visualTextOnly: 'SOLO TEXTO',
      swapImage: 'CAMBIAR',
      hideImage: 'OCULTAR',
      addImage: 'AÑADIR IMAGEN',
      proofOfWorkPost: 'POST PRUEBA DE TRABAJO',
      words: 'PALABRAS',
      chars: 'CAR.',
      editableNote: 'Editable arriba directamente. Sin hashtags, tono sobrio.',
      copiedPost: 'POST COPIADO',
      resetCard: 'RESTABLECER',
      cardPolarity: 'POLARIDAD DE TARJETA',
      polarityDark: 'OSCURO',
      polarityLight: 'CLARO',
      polarityAccent: 'LIMA ÁCIDO',
      contactSheetTitle: 'HOJA DE CONTACTO DEL DECK',
      contactSheetSub: 'SELECCIONA UNA TARJETA PARA EDITAR O EXPORTAR',
      footerBanner: 'ESTUDIO WRAPPA // EXPORTS GENERADOS LOCALMENTE',
    },
    feedback: {
      badge: 'CHECK-IN POST-WRAP',
      title: '¿Qué tal tu WRAPPA?',
      subtitle: '10 segundos para afinar la próxima versión.',
      closeAria: 'Cerrar modal de opinión',
      thanksTitle: '¡Gracias por tu opinión! ✓',
      closingAuto: 'CERRANDO AUTOMÁTICAMENTE...',
      yourRating: 'TU PUNTUACIÓN',
      selectStars: 'ELIGE DE 1 A 5 ESTRELLAS',
      ratingLabels: {
        1: '1 · Necesita mejoras',
        2: '2 · Puede ser más fino',
        3: '3 · Buena base',
        4: '4 · Muy sólido',
        5: '5 · Me encantó',
      },
      notesLabel: 'NOTAS (OPCIONAL)',
      notesPlaceholder:
        '¿Qué funcionó mejor o qué formato (como video o Figma) deberíamos priorizar?',
      submit: 'ENVIAR OPINIÓN',
      sending: 'ENVIANDO...',
      skip: 'Omitir por ahora',
      networkError: 'Error de red al enviar. Inténtalo de nuevo.',
      genericError: 'No pudimos enviar tu opinión ahora mismo.',
    },
    savedModal: {
      badge: 'BIBLIOTECA EN LA NUBE',
      title: 'Wraps guardados',
      signInLead: 'Inicia sesión con Google para guardar y abrir tus wraps en cualquier sesión.',
      signInSub: 'Tus archivos brutos y capturas siempre se quedan localmente en tu navegador.',
      signInCta: 'ENTRAR CON GOOGLE',
      loading: 'CARGANDO TUS WRAPS...',
      emptyTitle: 'Aún no hay wraps guardados.',
      emptyBody: 'Genera un wrap (o abre la Demo) y pulsa GUARDAR EN NUBE para verlo aquí.',
      open: 'ABIERTO',
      load: 'ABRIR',
      cardsSuffix: 'TARJETAS',
    },
  },
};
