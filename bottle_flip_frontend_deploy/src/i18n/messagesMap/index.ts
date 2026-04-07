import { mergeMessagesMaps } from 'utils-shared/i18n';
import { messagesMap as messagesMapUiPixi } from 'components-ui-pixi';
import { messagesMap as messagesMapUiHtml } from 'components-ui-html';

import en from './en';
import fr from './fr';
import ru from './ru';
import zh from './zh';

/** Minimal set for testing (same pattern as apps/lines). Extend when adding locales. */
const messagesMapGame = {
	en,
	fr,
	ru,
	zh,
};

const messagesMap = mergeMessagesMaps([messagesMapGame, messagesMapUiPixi, messagesMapUiHtml]);

export default messagesMap;
