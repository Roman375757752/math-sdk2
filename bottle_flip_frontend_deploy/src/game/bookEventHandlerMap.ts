import type { BookEventHandlerMap } from 'utils-book';
import { stateBet } from 'state-shared';

import { eventEmitter } from './eventEmitter';
import { interactiveRoundBridge } from './interactiveRoundBridge';
import type { BookEvent, BookEventContext, BookEventOfType } from './typesBookEvent';

export const bookEventHandlerMap: BookEventHandlerMap<BookEvent, BookEventContext> = {
	winInfo: async (bookEvent: BookEventOfType<'winInfo'>) => {
		await eventEmitter.broadcastAsync({ type: 'winInfo', data: bookEvent });
	},
	finalWin: async (bookEvent: BookEventOfType<'finalWin'>) => {
		const amount = bookEvent.fromInteractive
			? interactiveRoundBridge.totalWinCents
			: bookEvent.amount;
		stateBet.winBookEventAmount = amount;
		await eventEmitter.broadcastAsync({ type: 'finalWin', data: bookEvent });
	},
};
