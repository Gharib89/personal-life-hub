// The English translation file: every string a screen shows, by key. `{name}` is filled in by `t`.
export const en = {
  'auth.signInTitle': 'Sign in',
  'auth.signUpTitle': 'Create account',
  'auth.email': 'Email',
  'auth.password': 'Password',
  'auth.signIn': 'Sign in',
  'auth.signUp': 'Sign up',
  'auth.toSignIn': 'Have an account? Sign in',
  'auth.toSignUp': 'New here? Create an account',
  // A failure's {reason} is the system's own text, shown as it came.
  'auth.signInFailed': "Couldn't sign in: {reason}",
  'auth.signUpFailed': "Couldn't create the account: {reason}",
  'preferences.title': 'Preferences',
  'preferences.waiting': 'Waiting for the first sync...',
  'preferences.displayName': 'Display name',
  'preferences.language': 'Language',
  'preferences.timeZone': 'Time zone',
  'preferences.firstDay': 'First day of week',
  'preferences.unit': 'Temperature unit',
  'preferences.celsius': 'Celsius',
  'preferences.fahrenheit': 'Fahrenheit',
  'preferences.currency': 'Base currency',
  'preferences.hijri': 'Show hijri dates',
  'preferences.hijriAdjustment': 'Hijri Adjustment (days)',
  'preferences.today': 'Today: {date}, {time}',
  'preferences.save': 'Save',
  'preferences.saveFailed': "Couldn't save: {reason}",
  'preferences.version': 'version {n}',
  'preferences.signOut': 'Sign out',
  'preferences.signOutFailed': "Couldn't sign out: {reason}",
  'preferences.ai': 'AI assistance',
  'preferences.aiFailed': "Couldn't change AI assistance: {reason}",
  'ai.disclosureTitle': 'Turn on AI assistance?',
  'ai.disclosureWho':
    'AI features send what they need to Anthropic, the company that makes the Claude models, and nothing else.',
  'ai.disclosureCapture':
    "Capture sends the sentence you type, today's date and time in your time zone, the day your week starts, and the names of your calendars and task lists.",
  'ai.disclosureBriefing':
    "The Daily Briefing sends today's events and tasks, the weather and the next prayer time.",
  'ai.disclosureNever':
    'Note bodies, event descriptions, attendees and your account details are never sent.',
  'ai.disclosureLog':
    'Each request is kept as an AI Interaction you can see and delete. Each one is removed after 90 days.',
  'ai.turnOn': 'Turn AI on',
  'ai.notNow': 'Not now',
  'sync.status': 'sync: {status}',
  'sync.statusWithError': 'sync: {status} ({reason})',
  'sync.uploading': 'uploading',
  'sync.connected': 'connected',
  'sync.connecting': 'connecting',
  'sync.offline': 'offline',
  // Each language's name is written in that language, in both files.
  'language.en': 'English',
  'language.ar': 'العربية',
  'language.reloadTitle': 'Switch language?',
  'language.reloadBody': 'The app reloads to change its layout direction.',
  'language.reload': 'Reload',
  'language.cancel': 'Cancel',
} as const;

export type TranslationKey = keyof typeof en;
