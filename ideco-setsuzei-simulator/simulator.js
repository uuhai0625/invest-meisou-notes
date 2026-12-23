(function () {
  // 2026年12月分の掛金からの上限(国民年金基金連合会 K-033、2026年12月1日現在)
  var CATEGORY_LIMITS = {
    jieigyo: { label: '自営業等(第1号被保険者)。国民年金基金・付加保険料と合わせた枠です', max: 75000 },
    kaisha_nashi: { label: '会社員(勤め先に企業年金なし)', max: 62000 },
    kaisha_ari: { label: '62,000円から会社の掛金などを引いた額', max: 62000 },
    koumuin: { label: '公務員(62,000円−共済掛金相当額8,000円)', max: 54000 },
    fuyou: { label: '専業主婦・主夫(第3号被保険者)', max: 23000 }
  };
  var MIN_CONTRIBUTION = 5000;

  var RECONSTRUCTION_SURTAX = 1.021; // 復興特別所得税(所得税額の2.1%)
  var RESIDENT_TAX_RATE = 0.10; // 住民税(所得割)は自治体を問わず一律10%と仮定

  // 所得税の速算表: [この金額以下, 税率, 控除額]
  var TAX_BRACKETS = [
    [1950000, 0.05, 0],
    [3300000, 0.10, 97500],
    [6950000, 0.20, 427500],
    [9000000, 0.23, 636000],
    [18000000, 0.33, 1536000],
    [40000000, 0.40, 2796000],
    [Infinity, 0.45, 4796000]
  ];

  function incomeTax(taxableIncome) {
    for (var i = 0; i < TAX_BRACKETS.length; i++) {
      if (taxableIncome <= TAX_BRACKETS[i][0]) return taxableIncome * TAX_BRACKETS[i][1] - TAX_BRACKETS[i][2];
    }
  }

  function yen(n) {
    return Math.round(n).toLocaleString('ja-JP') + '円';
  }

  document.addEventListener('DOMContentLoaded', function () {
    var categorySelect = document.getElementById('ideco-sim-category');
    var employerField = document.getElementById('ideco-sim-employer-field');
    var employerInput = document.getElementById('ideco-sim-employer');
    var contributionInput = document.getElementById('ideco-sim-contribution');
    var contributionHint = document.getElementById('ideco-sim-contribution-hint');
    var incomeInput = document.getElementById('ideco-sim-income');
    var yearsInput = document.getElementById('ideco-sim-years');
    var returnInput = document.getElementById('ideco-sim-return');
    var form = document.getElementById('ideco-sim-form');
    var resultBox = document.getElementById('ideco-sim-result');

    if (!form) return;

    function employerEntered() {
      return employerInput.value !== '' && Number(employerInput.value) >= 0;
    }

    // 加入区分ごとの上限(会社の掛金などが未入力ならnull)。企業年金がある会社員は、会社の掛金などを引いて1,000円未満を切り捨てる
    function currentLimit() {
      var max = CATEGORY_LIMITS[categorySelect.value].max;
      if (categorySelect.value !== 'kaisha_ari') return max;
      if (!employerEntered()) return null;
      var employer = Number(employerInput.value);
      return Math.max(Math.floor((max - employer) / 1000) * 1000, 0);
    }

    function applyLimit() {
      var limit = currentLimit();
      employerField.hidden = categorySelect.value !== 'kaisha_ari';
      employerInput.setAttribute('aria-invalid', limit === null || limit < MIN_CONTRIBUTION ? 'true' : 'false');
      if (limit === null) {
        contributionInput.removeAttribute('max');
        contributionHint.textContent = '「会社の掛金など」を0円以上の数字で入力すると、上限を表示します。金額が分からない時は0にせず、勤務先などで確認してください。0と入れるのは、会社の掛金などが0円だと確認できた人だけです。';
        return;
      }
      if (limit < MIN_CONTRIBUTION) {
        contributionHint.textContent = '会社の掛金などを引いた残りが、掛金の最低額(月5,000円)を下回るため、iDeCoの掛金は出せない計算です。勤務先や運営管理機関で確認してください。';
        return;
      }
      contributionInput.max = limit;
      contributionHint.textContent = '上限: 月額' + limit.toLocaleString('ja-JP') + '円(' + CATEGORY_LIMITS[categorySelect.value].label + ')。iDeCoの掛金は月5,000円以上・1,000円単位です。';
    }

    // 条件を変えたら、前の計算結果は隠す
    function onEdit() {
      resultBox.classList.remove('is-shown');
      applyLimit();
    }

    form.addEventListener('input', onEdit);
    form.addEventListener('change', onEdit);
    applyLimit();

    form.addEventListener('submit', function (e) {
      e.preventDefault();

      applyLimit();
      var limit = currentLimit();
      if (limit === null || limit < MIN_CONTRIBUTION) {
        employerInput.focus();
        return;
      }
      if (!(Number(contributionInput.value) > 0)) {
        contributionHint.textContent = '毎月の掛金額を入力してください。上限は月額' + limit.toLocaleString('ja-JP') + '円です。';
        contributionInput.focus();
        return;
      }
      if (incomeInput.value === '') {
        contributionHint.textContent = '課税所得を入力してください。ない人は0と入れます。';
        incomeInput.focus();
        return;
      }
      var entered = Number(contributionInput.value);
      var monthly = entered;
      monthly = Math.round(monthly / 1000) * 1000;
      monthly = Math.max(MIN_CONTRIBUTION, Math.min(monthly, limit));
      contributionInput.value = monthly;

      var taxableIncome = Math.max(Number(incomeInput.value) || 0, 0);

      var years = Math.round(Number(yearsInput.value) || 0);
      years = Math.max(1, Math.min(years, 45));
      yearsInput.value = years;

      var annualReturnPct = Math.min(Math.max(Number(returnInput.value) || 0, 0), 15);
      returnInput.value = annualReturnPct;

      var annualContribution = monthly * 12;
      // 控除前と控除後の税額の差。課税所得を超える掛金の分は、軽くなる税額がない
      var deduction = Math.min(annualContribution, taxableIncome);
      var incomeTaxSaving = (incomeTax(taxableIncome) - incomeTax(taxableIncome - deduction)) * RECONSTRUCTION_SURTAX;
      var residentTaxSaving = deduction * RESIDENT_TAX_RATE;
      var annualSaving = incomeTaxSaving + residentTaxSaving;
      var totalSaving = annualSaving * years;
      var totalContribution = annualContribution * years;

      var months = years * 12;
      var monthlyRate = Math.pow(1 + annualReturnPct / 100, 1 / 12) - 1;
      var futureValue;
      if (monthlyRate === 0) {
        futureValue = monthly * months;
      } else {
        futureValue = monthly * ((Math.pow(1 + monthlyRate, months) - 1) / monthlyRate);
      }
      var investmentGain = futureValue - totalContribution;

      document.getElementById('ideco-sim-out-annual-saving').textContent = yen(annualSaving);
      document.getElementById('ideco-sim-out-breakdown').textContent =
        (monthly !== entered ? '掛金を月' + yen(monthly) + 'に直して計算しました。' : '') +
        '内訳(年間): 所得税分 約' + yen(incomeTaxSaving) + '(掛金を引く前と後の税額の差、復興特別所得税込み) + 住民税分 約' + yen(residentTaxSaving) + '(税率10%)' +
        (deduction < annualContribution ? '。掛金の年額が課税所得を超えているため、超えた分は節税額に入れていません' : '') +
        (categorySelect.value === 'fuyou' ? '。専業主婦・主夫の方は、ご自身に課税所得(パート収入など)がある場合のみ節税効果が出ます。課税所得がゼロの場合、この試算では0円です' : '') + '。';
      document.getElementById('ideco-sim-out-total-saving').textContent = yen(totalSaving);
      document.getElementById('ideco-sim-out-total-contribution').textContent = yen(totalContribution);
      document.getElementById('ideco-sim-out-future-value').textContent = yen(futureValue);
      document.getElementById('ideco-sim-out-gain').textContent = yen(investmentGain);

      resultBox.classList.add('is-shown');
      resultBox.scrollIntoView({ behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'nearest' });
    });
  });
})();
