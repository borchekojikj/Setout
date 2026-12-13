/* eslint-disable */
// Overview filters and the tour page's photo + route. Loaded on its own, next
// to bundle.js, so it needs no build step. Without it every tour stays listed.
(function() {
  var all = function(selector, root) {
    return Array.prototype.slice.call(
      (root || document).querySelectorAll(selector)
    );
  };
  var press = function(buttons, active) {
    buttons.forEach(function(button) {
      button.setAttribute('aria-pressed', String(button === active));
    });
  };

  // FILTER THE TOUR LIST
  var filters = document.querySelector('.filters');
  if (filters) {
    var rows = all('.tour-row').map(function(el) {
      return {
        el: el,
        level: el.dataset.difficulty,
        months: el.dataset.months ? el.dataset.months.split(',') : []
      };
    });
    var levelButtons = all('[data-level]', filters);
    var monthButtons = all('[data-month]', filters);
    var count = filters.querySelector('.filters__count');
    var level = '';
    var month = '';

    var matches = function(row, l, m) {
      return (!l || row.level === l) && (!m || row.months.indexOf(m) > -1);
    };
    var some = function(l, m) {
      return rows.some(function(row) {
        return matches(row, l, m);
      });
    };
    var render = function() {
      var shown = 0;
      rows.forEach(function(row) {
        var ok = matches(row, level, month);
        row.el.hidden = !ok;
        if (ok) shown += 1;
      });
      levelButtons.forEach(function(button) {
        button.disabled = !some(button.dataset.level, '');
        if (button.dataset.level === level) press(levelButtons, button);
      });
      monthButtons.forEach(function(button) {
        button.disabled = !some(level, button.dataset.month);
        if (button.dataset.month === month) press(monthButtons, button);
      });
      count.textContent = shown === 1 ? '1 tour' : shown + ' tours';
    };

    levelButtons.forEach(function(button) {
      button.addEventListener('click', function() {
        level = button.dataset.level;
        // Never leave the visitor on an empty list
        if (!some(level, month)) month = '';
        render();
      });
    });
    monthButtons.forEach(function(button) {
      button.addEventListener('click', function() {
        month = button.dataset.month;
        render();
      });
    });

    filters.hidden = false;
    render();
  }

  // TOUR PAGE: PHOTOS AND ROUTE
  var stage = document.querySelector('.stage');
  if (stage) {
    var photos = all('.stage__photos > img', stage);
    var thumbs = all('[data-photo]', stage);
    var stops = all('[data-stop]', stage);
    var markers = all('.route-map__stop', stage);

    var showPhoto = function(index) {
      photos.forEach(function(photo, i) {
        photo.hidden = i !== index;
      });
      press(thumbs, thumbs[index]);
    };

    thumbs.forEach(function(thumb, i) {
      thumb.addEventListener('click', function() {
        showPhoto(i);
      });
    });
    stops.forEach(function(stop, i) {
      stop.addEventListener('click', function() {
        press(stops, stop);
        markers.forEach(function(marker, n) {
          marker.classList.toggle('is-on', n === i);
        });
        // Only stops that have their own photo change the picture
        if (stop.dataset.stopPhoto) showPhoto(Number(stop.dataset.stopPhoto));
      });
    });

    var strip = stage.querySelector('.thumbs');
    if (strip) strip.hidden = false;
  }
})();
