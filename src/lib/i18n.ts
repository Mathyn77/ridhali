export type Language = 'en' | 'dv';

export interface Dictionary {
  dir: 'ltr' | 'rtl';
  langName: string;
  switchLangLabel: string;
  brand: {
    name: string;
    tagline: string;
    description: string;
  };
  nav: {
    home: string;
    news: string;
    customPages: string;
    editorWorkspace: string;
    adminDashboard: string;
    pageBuilder: string;
    login: string;
    logout: string;
    setup: string;
    searchPlaceholder: string;
  };
  home: {
    breakingNews: string;
    featuredStory: string;
    latestArticles: string;
    memberExclusive: string;
    readMore: string;
    minRead: string;
    views: string;
    categories: string;
    allCategories: string;
    visualPagesSection: string;
    newsletterTitle: string;
    newsletterSub: string;
    subscribe: string;
  };
  article: {
    by: string;
    publishedOn: string;
    updatedOn: string;
    share: string;
    bookmark: string;
    comments: string;
    leaveComment: string;
    submitComment: string;
    relatedArticles: string;
  };
  admin: {
    dashboardTitle: string;
    overview: string;
    postsAndPages: string;
    visualBuilder: string;
    categories: string;
    mediaLibrary: string;
    usersAndRoles: string;
    siteSettings: string;
    auditLogs: string;
    createNew: string;
    totalPosts: string;
    published: string;
    inReview: string;
    drafts: string;
    totalUsers: string;
    mediaFiles: string;
  };
}

export const dictionaries: Record<Language, Dictionary> = {
  en: {
    dir: 'ltr',
    langName: 'English',
    switchLangLabel: 'ދިވެހި (RTL)',
    brand: {
      name: 'Ridhali',
      tagline: 'ONLINE MEDIA',
      description: 'Premier Bilingual Digital Publication & Visual Publishing Platform in English and Dhivehi.',
    },
    nav: {
      home: 'Home',
      news: 'News & Reports',
      customPages: 'Landing Pages',
      editorWorkspace: 'Content Studio',
      adminDashboard: 'Admin Dashboard',
      pageBuilder: 'Visual Builder',
      login: 'Sign In',
      logout: 'Sign Out',
      setup: 'Initial Setup',
      searchPlaceholder: 'Search stories in English or Dhivehi...',
    },
    home: {
      breakingNews: 'BREAKING',
      featuredStory: 'Featured Cover Story',
      latestArticles: 'Latest Dispatches & Analysis',
      memberExclusive: 'Special Feature',
      readMore: 'Read Full Story',
      minRead: 'min read',
      views: 'views',
      categories: 'Editorial Sections',
      allCategories: 'All Sections',
      visualPagesSection: 'Interactive Visual Pages',
      newsletterTitle: 'Ridhali Daily Briefing',
      newsletterSub: 'Get bilingual investigative journalism and Maldivian policy updates delivered daily.',
      subscribe: 'Subscribe',
    },
    article: {
      by: 'By',
      publishedOn: 'Published',
      updatedOn: 'Updated',
      share: 'Share Story',
      bookmark: 'Save to Bookmarks',
      comments: 'Reader Discussion',
      leaveComment: 'Contribute to the discussion...',
      submitComment: 'Post Comment',
      relatedArticles: 'More from Ridhali Online Media',
    },
    admin: {
      dashboardTitle: 'Ridhali Administration & CMS',
      overview: 'System Overview',
      postsAndPages: 'Articles & Pages',
      visualBuilder: 'Drag & Drop Builder',
      categories: 'Categories',
      mediaLibrary: 'Media Library',
      usersAndRoles: 'Users & Permissions',
      siteSettings: 'Site Settings',
      auditLogs: 'Security Audit Log',
      createNew: 'New Article / Page',
      totalPosts: 'Total Content',
      published: 'Published Live',
      inReview: 'Pending Review',
      drafts: 'Drafts',
      totalUsers: 'Registered Accounts',
      mediaFiles: 'Media Assets',
    },
  },
  dv: {
    dir: 'rtl',
    langName: 'ދިވެހި',
    switchLangLabel: 'English (LTR)',
    brand: {
      name: 'ރިދަލި',
      tagline: 'އޮންލައިން މީޑިއާ',
      description: 'ދިވެހި އަދި އިނގިރޭސި ބަހުން ޝާއިޢުކުރާ ޒަމާނީ އޮންލައިން ނޫސްވެރިކަމާއި ވެބްސައިޓް މެނޭޖްމަންޓް ޕްލެޓްފޯމް.',
    },
    nav: {
      home: 'ފުރަތަމަ ޞަފްޙާ',
      news: 'ޚަބަރާއި ރިޕޯޓް',
      customPages: 'ޚާއްޞަ ޞަފްޙާތައް',
      editorWorkspace: 'ކޮންޓެންޓް ސްޓޫޑިއޯ',
      adminDashboard: 'އެޑްމިން ޑޭޝްބޯޑް',
      pageBuilder: 'ޕޭޖް ބިލްޑަރ',
      login: 'ވަންނަވާ',
      logout: 'ނިކުންނަވާ',
      setup: 'ފުރަތަމަ ސެޓަޕް',
      searchPlaceholder: 'ދިވެހި ނުވަތަ އިނގިރޭސި ބަހުން ޚަބަރު ހޯއްދަވާ...',
    },
    home: {
      breakingNews: 'ކުއްލި ޚަބަރު',
      featuredStory: 'ޚާއްޞަ ފީޗަރ ރިޕޯޓް',
      latestArticles: 'އެންމެ ފަހުގެ ޚަބަރާއި މަޒުމޫނު',
      memberExclusive: 'ޚާއްޞަ ރިޕޯޓް',
      readMore: 'އިތުރަށް ވިދާޅުވުމަށް',
      minRead: 'މިނެޓުގެ ކިޔުމެއް',
      views: 'ފަހަރު ކިޔާފައި',
      categories: 'ޚަބަރުގެ ބައިތައް',
      allCategories: 'ހުރިހާ ބައިތައް',
      visualPagesSection: 'ވިޜުއަލް ޕޭޖް ބިލްޑަރުން ފަރުމާކޮށްފައިވާ ޞަފްޙާތައް',
      newsletterTitle: 'ރިދަލި ޚަބަރު ސިޓީ',
      newsletterSub: 'ދިވެހި އަދި އިނގިރޭސި ބަހުން އެންމެ މުހިންމު ތަޙުޤީޤީ ރިޕޯޓްތައް ކޮންމެ ދުވަހަކު ހޯއްދަވާ.',
      subscribe: 'ސަބްސްކްރައިބް',
    },
    article: {
      by: 'ލިޔުނީ:',
      publishedOn: 'ޝާއިޢުކުރީ:',
      updatedOn: 'އިޞްލާޙުކުރީ:',
      share: 'ޙިއްޞާކުރައްވާ',
      bookmark: 'ފަހުން ކިޔުމަށް ރައްކާކުރައްވާ',
      comments: 'ކިޔުންތެރިންގެ ޚިޔާލު',
      leaveComment: 'ތިޔަބޭފުޅާގެ ޚިޔާލު ލިޔުއްވާ...',
      submitComment: 'ޚިޔާލު ފޮނުއްވާ',
      relatedArticles: 'ރިދަލި އޮންލައިންގެ އިތުރު ލިޔުންތައް',
    },
    admin: {
      dashboardTitle: 'ރިދަލި އެޑްމިނިސްޓްރޭޝަން އަދި ސީ.އެމް.އެސް',
      overview: 'މައިގަނޑު ތަފާސްހިސާބު',
      postsAndPages: 'ލިޔުންތަކާއި ޞަފްޙާތައް',
      visualBuilder: 'ވިޜުއަލް ޕޭޖް ބިލްޑަރ',
      categories: 'ކެޓަގަރީތައް',
      mediaLibrary: 'މީޑިއާ ލައިބްރަރީ',
      usersAndRoles: 'ޔޫޒަރުންނާއި ހުއްދަތައް',
      siteSettings: 'ވެބްސައިޓް ސެޓިންގްސް',
      auditLogs: 'ސެކިއުރިޓީ ލޮގް',
      createNew: 'އައު ލިޔުމެއް / ޞަފްޙާއެއް',
      totalPosts: 'ޖުމްލަ ލިޔުންތައް',
      published: 'ޝާއިޢުކުރެވިފައި',
      inReview: 'ފާސްކުރުމުގެ މަރުޙަލާގައި',
      drafts: 'ޑްރާފްޓް',
      totalUsers: 'ރަޖިސްޓްރީވެފައިވާ ޔޫޒަރުން',
      mediaFiles: 'މީޑިއާ ފައިލްތައް',
    },
  },
};

