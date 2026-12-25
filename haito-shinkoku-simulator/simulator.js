(function (root) {
  // 所得税の速算表(国税庁No.2260、令和8年4月1日現在): [この金額未満, 税率, 控除額]
  var TAX_BRACKETS = [
    [1950000, 0.05, 0],
    [3300000, 0.10, 97500],
    [6950000, 0.20, 427500],
    [9000000, 0.23, 636000],
    [18000000, 0.33, 1536000],
    [40000000, 0.40, 2796000],
    [Infinity, 0.45, 4796000]
  ];
  var SURTAX = 1.021; // 復興特別所得税(令和9年分からは防衛特別所得税との合計で同じ2.1%)
  var RESIDENT_RATE = 0.10; // 住民税の所得割は一律10%と仮定
  var FLAT_INCOME = 0.15315;
  var FLAT_RESIDENT = 0.05;
  var THRESHOLD = 10000000;
  var MAX = 10000000000; // 入力の上限(100億円)

  // 配当控除の率 [所得税 1,000万円以下の部分, 超える部分, 住民税 以下, 超える部分]
  // 所得税=国税庁No.1250、住民税=横浜市「税額控除(令和8年度課税以降)」の市民税と県民税の合計
  var CREDIT = {
    kabu: [0.10, 0.05, 0.028, 0.014],
    toushin: [0.05, 0.025, 0.014, 0.007],
    toushin_gaika: [0.025, 0.0125, 0.007, 0.0035],
    nashi: [0, 0, 0, 0]
  };

  function incomeTax(x) {
    for (var i = 0; i < TAX_BRACKETS.length; i++) {
      if (x < TAX_BRACKETS[i][0]) return x * TAX_BRACKETS[i][1] - TAX_BRACKETS[i][2];
    }
  }

  // base=配当を除く課税所得, dividend=税引前の配当, loss=上場株式等の売却損(今年分と繰越分)
  function compare(base, dividend, kind, loss) {
    var rate = CREDIT[kind];
    var total = base + dividend;
    var over = Math.min(dividend, Math.max(total - THRESHOLD, 0));
    var under = dividend - over;

    var taxBefore = incomeTax(base);
    var taxAfter = incomeTax(total);
    var credit = Math.min(under * rate[0] + over * rate[1], taxAfter);
    var residentCredit = under * rate[2] + over * rate[3];
    var sougouIncome = (taxAfter - credit - taxBefore) * SURTAX;
    var sougouResident = dividend * RESIDENT_RATE - residentCredit;

    var remaining = Math.max(dividend - loss, 0);
    return {
      fuyou: { income: dividend * FLAT_INCOME, resident: dividend * FLAT_RESIDENT },
      sougou: { income: sougouIncome, resident: sougouResident },
      bunri: { income: remaining * FLAT_INCOME, resident: remaining * FLAT_RESIDENT }
    };
  }

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = { compare: compare, incomeTax: incomeTax };
    return;
  }

  function yen(n) {
    var r = Math.round(n);
    return (r === 0 ? 0 : r).toLocaleString('ja-JP') + '円';
  }

  document.addEventListener('DOMContentLoaded', function () {
    var form = document.getElementById('haito-sim-form');
    if (!form) return;
    var result = document.getElementById('haito-sim-result');
    var error = document.getElementById('haito-sim-error');
    var fields = {
      dividend: document.getElementById('haito-sim-dividend'),
      base: document.getElementById('haito-sim-base'),
      loss: document.getElementById('haito-sim-loss')
    };
    var kind = document.getElementById('haito-sim-kind');

    function onEdit() {
      result.classList.remove('is-shown');
      error.textContent = '';
      Object.keys(fields).forEach(function (k) { fields[k].removeAttribute('aria-invalid'); });
    }
    form.addEventListener('input', onEdit);
    form.addEventListener('change', onEdit);

    function fail(input, message) {
      error.textContent = message;
      input.setAttribute('aria-invalid', 'true');
      input.focus();
    }

    form.addEventListener('submit', function (e) {
      e.preventDefault();
      onEdit();
      var dividend = Number(fields.dividend.value);
      var base = Number(fields.base.value);
      var loss = Number(fields.loss.value);
      if (fields.dividend.value === '' || !(dividend >= 1 && dividend <= MAX)) return fail(fields.dividend, '配当の額を、1円以上100億円以下の数字で入力してください。');
      if (fields.base.value === '' || !(base >= 0 && base <= MAX)) return fail(fields.base, '課税所得を、0円以上100億円以下の数字で入力してください。ない人は0と入れます。');
      if (fields.loss.validity.badInput || !(loss >= 0 && loss <= MAX)) return fail(fields.loss, '売却損は、マイナスやカンマをつけずに0円以上100億円以下の数字で入力してください。ない人は0と入れます。');

      var r = compare(base, dividend, kind.value, loss);
      var none = r.fuyou.income + r.fuyou.resident;
      ['fuyou', 'sougou', 'bunri'].forEach(function (key) {
        var sum = r[key].income + r[key].resident;
        document.getElementById('haito-sim-' + key + '-total').textContent = yen(sum);
        document.getElementById('haito-sim-' + key + '-detail').textContent =
          '所得税 ' + yen(r[key].income) + ' / 住民税 ' + yen(r[key].resident);
        if (key === 'fuyou') return;
        var diff = Math.round(sum) - Math.round(none);
        document.getElementById('haito-sim-' + key + '-diff').textContent =
          diff === 0 ? '申告しない場合と同じ' : '申告しない場合より ' + yen(Math.abs(diff)) + (diff < 0 ? '少ない' : '多い');
      });
      document.getElementById('haito-sim-note-minus').hidden = r.sougou.income >= 0;
      document.getElementById('haito-sim-note-zero').hidden = base !== 0;
      result.classList.add('is-shown');
      document.getElementById('haito-sim-result-title').focus({ preventScroll: true });
      result.scrollIntoView({ behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'nearest' });
      if (typeof window.gtag === 'function') window.gtag('event', 'haito_calculate', { page_path: location.pathname });
    });
  });
})(this);
