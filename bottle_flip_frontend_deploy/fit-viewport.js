/**
 * Scales .bf-game with object-fit: contain — full UI always visible, no clipping.
 * Letterboxing is unavoidable when aspect ratios differ; CSS matches page background so bands blend in.
 */
(function () {
	var scheduled = false;
	var t = null;
	var pad = 6;

	function contentBox(shell) {
		var cs = getComputedStyle(shell);
		var pl = parseFloat(cs.paddingLeft) || 0;
		var pr = parseFloat(cs.paddingRight) || 0;
		var pt = parseFloat(cs.paddingTop) || 0;
		var pb = parseFloat(cs.paddingBottom) || 0;
		var vw = shell.clientWidth - pl - pr;
		var vh = shell.clientHeight - pt - pb;
		return { vw: Math.max(1, vw), vh: Math.max(1, vh) };
	}

	function fit() {
		var shell = document.querySelector('.bf-shell');
		var game = document.querySelector('.bf-game');
		if (!shell || !game) return;

		var wrap = shell.querySelector('.bf-scale-wrap');
		if (!wrap) {
			wrap = document.createElement('div');
			wrap.className = 'bf-scale-wrap';
			game.parentNode.insertBefore(wrap, game);
			wrap.appendChild(game);
		}

		game.style.minHeight = '';
		game.style.minHeight = 'unset';
		game.style.height = 'auto';
		game.style.maxHeight = 'none';

		shell.style.boxSizing = 'border-box';
		shell.style.width = '100%';
		shell.style.maxWidth = '100%';
		shell.style.display = 'flex';
		shell.style.flexDirection = 'column';
		shell.style.alignItems = 'stretch';
		shell.style.justifyContent = 'center';
		shell.style.minHeight = '100vh';
		shell.style.minHeight = '100dvh';
		shell.style.height = '100vh';
		shell.style.height = '100dvh';
		shell.style.maxHeight = '100vh';
		shell.style.maxHeight = '100dvh';
		shell.style.overflow = 'hidden';
		shell.style.paddingLeft = Math.max(4, pad) + 'px';
		shell.style.paddingRight = Math.max(4, pad) + 'px';
		shell.style.paddingTop = 'max(' + Math.max(4, pad) + 'px, env(safe-area-inset-top, 0px))';
		shell.style.paddingBottom = 'max(' + Math.max(4, pad) + 'px, env(safe-area-inset-bottom, 0px))';

		wrap.style.width = '100%';
		wrap.style.flex = '1 1 auto';
		wrap.style.minHeight = '0';
		wrap.style.maxWidth = '100%';
		wrap.style.boxSizing = 'border-box';
		wrap.style.marginLeft = 'auto';
		wrap.style.marginRight = 'auto';
		wrap.style.overflow = 'hidden';
		wrap.style.position = 'relative';
		wrap.style.display = 'block';

		game.style.transform = 'none';
		game.style.width = '100%';
		game.style.maxWidth = '100%';
		game.style.marginLeft = 'auto';
		game.style.marginRight = 'auto';
		game.style.boxSizing = 'border-box';

		void game.offsetWidth;

		var w = game.offsetWidth;
		var h = game.offsetHeight;
		if (w < 48 || h < 48) return;

		var box = contentBox(shell);
		var vw = box.vw;
		var vh = box.vh;

		/* Contain: entire panel fits; may leave side/top/bottom bands */
		var s = Math.min(vw / w, vh / h);
		if (s > 4) s = 4;

		var sw = w * s;
		var sh = h * s;
		var tx = (vw - sw) / 2;
		var ty = (vh - sh) / 2;

		game.style.transformOrigin = 'top left';
		game.style.transform = 'translate(' + tx + 'px,' + ty + 'px) scale(' + s + ')';

		wrap.style.height = Math.ceil(vh) + 'px';

		document.documentElement.style.height = '100%';
		document.documentElement.style.overflow = 'hidden';
		document.body.style.overflow = 'hidden';
		document.body.style.margin = '0';
		document.body.style.minHeight = '100vh';
		document.body.style.minHeight = '100dvh';

		var root = document.body.firstElementChild;
		if (root && root !== shell) {
			root.style.minHeight = '100%';
			root.style.height = '100%';
			root.style.width = '100%';
			root.style.overflow = 'hidden';
		}
	}

	function scheduleFit() {
		if (scheduled) return;
		scheduled = true;
		requestAnimationFrame(function () {
			scheduled = false;
			fit();
		});
	}

	function debouncedFit() {
		if (t) clearTimeout(t);
		t = setTimeout(scheduleFit, 72);
	}

	function start() {
		if (!document.querySelector('.bf-game')) {
			requestAnimationFrame(start);
			return;
		}
		scheduleFit();
		window.addEventListener('resize', debouncedFit);
		if (window.visualViewport) {
			window.visualViewport.addEventListener('resize', debouncedFit);
			window.visualViewport.addEventListener('scroll', debouncedFit);
		}
		window.addEventListener('orientationchange', function () {
			setTimeout(scheduleFit, 200);
		});
		var game = document.querySelector('.bf-game');
		if (game && typeof ResizeObserver !== 'undefined') {
			var ro = new ResizeObserver(scheduleFit);
			ro.observe(game);
		}
		[0, 50, 120, 300, 800, 1600].forEach(function (ms) {
			setTimeout(scheduleFit, ms);
		});
	}

	if (document.readyState === 'loading') {
		document.addEventListener('DOMContentLoaded', start);
	} else {
		start();
	}
})();
