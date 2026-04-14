import { mergeMessagesMaps } from 'utils-shared/i18n';
import { messagesMap as messagesMapUiPixi } from 'components-ui-pixi';
import { messagesMap as messagesMapUiHtml } from 'components-ui-html';

import ar from './ar';
import de from './de';
import en from './en';
import es from './es';
import fl from './fl';
import fr from './fr';
import hl from './hl';
import id from './id';
import ja from './ja';
import ko from './ko';
import pl from './pl';
import pt from './pt';
import ru from './ru';
import tr from './tr';
import zh from './zh';
import vl from './vl';

/**
 * Stake Engine RGS "URL Structure": `lang` is ISO 639-1; see supported list in docs.
 * https://stake-engine.com/docs/rgs — do not ship partial translations for a locale.
 */
const messagesMapGame = {
	ar,
	de,
	en,
	es,
	fl,
	/** Doc lists `fi` (Finnish); asset key is `fl` in some previews */
	fi: fl,
	fr,
	hl,
	/** Doc lists `hi` (Hindi) */
	hi: hl,
	id,
	Id: id,
	ja,
	ko,
	pl,
	pt,
	ru,
	tr,
	zh,
	vl,
	/** Doc lists `vi` (Vietnamese) */
	vi: vl,
};

const messagesMap = mergeMessagesMaps([messagesMapGame, messagesMapUiPixi, messagesMapUiHtml]);

export default messagesMap;
