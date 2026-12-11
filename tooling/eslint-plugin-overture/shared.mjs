const CAST = ':matches(TSAsExpression, TSTypeAssertion)';

export const doubleCastRestrictions = [
  {
    selector: `${CAST}[expression.type=/^(TSAsExpression|TSTypeAssertion)$/]`,
    message:
      'Double casts hide type errors. Fix the type at its source: correct the declaration, add a module augmentation, or write a typed helper or type guard.',
  },
  {
    selector: `${CAST}[typeAnnotation.type='TSUnknownKeyword']`,
    message:
      'Casting to unknown is the first half of a double cast. Fix the type at its source: correct the declaration, add a module augmentation, or write a typed helper or type guard.',
  },
];

const PARSE_CALL =
  ":matches(CallExpression[callee.name='parse'], CallExpression[callee.property.name='parse'])";

export const swallowedParseErrorRestrictions = [
  {
    selector: `TryStatement[handler][handler.param=null] > BlockStatement.block ${PARSE_CALL}`,
    message:
      'This catch drops the parse error. Bind it and handle it: record it (an import pushes it to the error log), narrow it (instanceof SyntaxError or CsvError) to reject malformed input explicitly, or rethrow it.',
  },
];

export const syntaxRestrictions = [...doubleCastRestrictions, ...swallowedParseErrorRestrictions];

export const uploadRestrictions = [
  {
    selector: "CallExpression[callee.name='multer'] Property[key.name='fileFilter'] NewExpression[callee.name='Error']",
    message:
      'Reject uploads with new AppError(message, 400): multer forwards the error unchanged, and a plain Error reaches the client as a 500.',
  },
  {
    selector:
      "CallExpression[callee.property.name='diskStorage'] Property[key.name='filename'] CallExpression[callee.object.name='Date'][callee.property.name='now']",
    message:
      'Name upload temp files with randomUUID() from crypto: names built from Date.now() collide when two uploads land in the same millisecond, and the second overwrites the first.',
  },
];

export const apiErrorMessageRestrictions = [
  {
    selector:
      "MemberExpression[property.name='error'][object.property.name='data'][object.object.property.name='response']",
    message:
      "Read the server's error message with getApiErrorMessage(error, fallback) from src/lib/api.ts: it narrows with isAxiosError instead of casting the error.",
  },
];

export const errorResponseRestrictions = [
  {
    selector:
      "CallExpression[callee.property.name=/^(json|send)$/][callee.object.callee.property.name='status'][callee.object.arguments.0.value=500] MemberExpression[property.name='message']",
    message:
      "Answer an unexpected error with the generic 500 body { error: 'An unexpected error occurred' }; its real message stays in the logError output. Only AppError messages are written for clients.",
  },
];

export const errorHandlerArityRestrictions = [
  {
    selector:
      "VariableDeclarator[id.typeAnnotation.typeAnnotation.typeName.name='ErrorRequestHandler'] > :matches(ArrowFunctionExpression, FunctionExpression)[params.length<4]",
    message:
      'Declare all four parameters (err, req, res, next) on an error handler, prefixing unused ones with an underscore: Express only treats middleware with four parameters as an error handler.',
  },
];

export const utcDateRestrictions = [
  {
    selector:
      'CallExpression[callee.property.name=/^(get|set)(FullYear|Year|Month|Date|Day|Hours|Minutes)$/]',
    message:
      "Use the UTC methods (getUTCDate, setUTCDate, getUTCHours…), toISOString(), or compute the date in SQL: local-time Date methods follow the machine's timezone, so a backend run locally and the UTC container disagree.",
  },
];

export const clientImageSizeRestrictions = [
  {
    selector:
      'CallExpression[callee.property.name=/^(object|strictObject|looseObject|extend)$/] > ObjectExpression > Property:matches([key.name=/^(source_)?(width|height)$/], [key.value=/^(source_)?(width|height)$/])',
    message:
      "Never accept image dimensions in a request schema: drop the field and read width and height from the image's source on the server (getTitleImages for a TMDB file path).",
  },
];

export const imageLanguageRestrictions = [
  {
    selector:
      "Property[key.name='include_image_language'], Literal[value=/include_image_language/], TemplateElement[value.raw=/include_image_language/]",
    message:
      "Request TMDB images in every language: drop include_image_language and filter or pick in code with titleLanguageOrder(), inLanguages() and pickTitleLogo() (backend/src/utils/image-language.ts). A fixed filter hides the title's original-language logos and images.",
  },
  {
    selector:
      "BinaryExpression[operator=/^[!=]==?$/]:matches([left.property.name='iso_639_1'], [left.name='iso_639_1'])[right.type='Literal'][right.raw!='null'], BinaryExpression[operator=/^[!=]==?$/]:matches([right.property.name='iso_639_1'], [right.name='iso_639_1'])[left.type='Literal'][left.raw!='null']",
    message:
      "Never compare iso_639_1 to a fixed language: order and pick images by the title's language order on the server (titleLanguageOrder(), inLanguages(), pickTitleLogo() in backend/src/utils/image-language.ts) and render the result.",
  },
];

const YOUTUBE_EMBED_SOURCE = '/youtube(-nocookie)?\\.com.(embed|iframe_api)/';

export const youtubeEmbedSourceRestrictions = [
  {
    selector: `Literal[value=${YOUTUBE_EMBED_SOURCE}], TemplateElement[value.raw=${YOUTUBE_EMBED_SOURCE}]`,
    message:
      "Build YouTube players only with buildBackgroundPlayerHtml() or buildTrailerPlayerHtml() from src/lib/youtube-embed.ts: their typed player parameters keep autoplaying players at controls=0, playsinline=1, rel=0, iv_load_policy=3, fs=0 and disablekb=1, and they identify the app to YouTube with YOUTUBE_EMBED_BASE_URL.",
  },
];

const YOUTUBE_FORBIDDEN_PARAM = '(playlist|loop|modestbranding|showinfo|autohide|autoplay)';

export const youtubePlayerParamRestrictions = [
  {
    selector: `Property:matches([key.name=/^${YOUTUBE_FORBIDDEN_PARAM}$/], [key.value=/^${YOUTUBE_FORBIDDEN_PARAM}$/]), Literal[value=/[?&]${YOUTUBE_FORBIDDEN_PARAM}=/], TemplateElement[value.raw=/[?&]${YOUTUBE_FORBIDDEN_PARAM}=/]`,
    message:
      'Never pass playlist, loop, modestbranding, showinfo, autohide or autoplay to a YouTube player: playlist and loop switch it to playlist mode, which adds previous/next buttons; YouTube ignores modestbranding, showinfo and autohide; and playback starts with the IFrame API (playVideo()) from src/lib/youtube-embed.ts. Set parameters only in its typed AutoplayPlayerVars and TrailerPlayerVars.',
  },
  {
    selector: `Property:matches([key.name='controls'], [key.value='controls'])[value.value!=0], TSPropertySignature[key.name='controls'] > TSTypeAnnotation > TSLiteralType > Literal[value!=0], Literal[value=/[?&]controls=[^0]/], TemplateElement[value.raw=/[?&]controls=[^0]/]`,
    message:
      'YouTube players run with controls=0: the control bar opens YouTube settings (captions, quality, speed) that users must not reach. The Trailer tab is watched full screen in the native iOS player through playsinline=0. Set parameters only in AutoplayPlayerVars and TrailerPlayerVars in src/lib/youtube-embed.ts.',
  },
];

const YOUTUBE_WEBVIEW = "JSXOpeningElement[name.name='WebView']:has(Identifier[name='YOUTUBE_EMBED_BASE_URL'])";

export const youtubeWebViewNavigationRestrictions = [
  {
    selector: `${YOUTUBE_WEBVIEW}:not(:has(JSXSpreadAttribute > Identifier[name='YOUTUBE_EMBED_NAVIGATION']))`,
    message:
      'A YouTube WebView (one loading YOUTUBE_EMBED_BASE_URL) spreads {...YOUTUBE_EMBED_NAVIGATION} from src/lib/youtube-embed.ts: it loads only the embed page, the youtube-nocookie.com/embed/ player frame and about:blank in place, and opens every link the user taps and every new window outside the app with Linking.openURL, so YouTube is never browsed inside the player.',
  },
  {
    selector: `${YOUTUBE_WEBVIEW} > JSXAttribute[name.name=/^(originWhitelist|onShouldStartLoadWithRequest|onOpenWindow)$/]`,
    message:
      'Do not set originWhitelist, onShouldStartLoadWithRequest or onOpenWindow on a YouTube WebView: YOUTUBE_EMBED_NAVIGATION from src/lib/youtube-embed.ts owns them, so every player follows one navigation rule. Change that rule there.',
  },
];

const YOUTUBE_PLAYBACK_START_CALL =
  '(loadVideoById|loadVideoByUrl|loadPlaylist|cuePlaylist|nextVideo|previousVideo|playVideoAt|seekTo)';

export const youtubePlaybackStartRestrictions = [
  {
    selector: `MemberExpression[property.name=/^${YOUTUBE_PLAYBACK_START_CALL}$/], Literal[value=/\\b${YOUTUBE_PLAYBACK_START_CALL}\\b/], TemplateElement[value.raw=/\\b${YOUTUBE_PLAYBACK_START_CALL}\\b/]`,
    message:
      'Never call loadVideoById, loadVideoByUrl, loadPlaylist, cuePlaylist, nextVideo, previousVideo, playVideoAt or seekTo on a YouTube player: the load calls play as they load, seekTo plays a cued player, and the playlist calls switch to playlist mode. Prepare or reset a player with cueVideoById() (the constructor videoId cues too) and start it only with playVideo() through playerCommandScript() in src/lib/youtube-embed.ts, once useAutoplayClearance reports it clear.',
  },
];

export const commentRules = {
  'overture/no-jsdoc': 'error',
  'overture/no-banner-comments': 'error',
  'no-inline-comments': 'error',
  'no-warning-comments': ['error', { terms: ['todo', 'fixme', 'hack', 'xxx'], location: 'anywhere' }],
};

export const typescriptRules = {
  '@typescript-eslint/no-explicit-any': 'error',
  '@typescript-eslint/no-non-null-assertion': 'error',
  '@typescript-eslint/consistent-type-imports': [
    'error',
    { prefer: 'type-imports', fixStyle: 'separate-type-imports' },
  ],
  '@typescript-eslint/no-unused-vars': [
    'error',
    {
      argsIgnorePattern: '^_',
      varsIgnorePattern: '^_',
      ignoreRestSiblings: true,
    },
  ],
  '@typescript-eslint/explicit-module-boundary-types': 'error',
  '@typescript-eslint/ban-ts-comment': [
    'error',
    { 'ts-check': true, 'ts-expect-error': true, 'ts-ignore': true, 'ts-nocheck': true },
  ],
  '@eslint-community/eslint-comments/no-use': ['error', { allow: [] }],
  'no-console': 'error',
  'no-restricted-syntax': ['error', ...syntaxRestrictions],
};
