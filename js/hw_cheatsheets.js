/**
 * hw_cheatsheets.js
 * Библиотека шпаргалок к домашним заданиям + выдвижная панель просмотра
 * для teacher.html (предпросмотр при сборке Д/З) и homework.html (ученик).
 */
(function (root) {
  'use strict';

  function esc(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function buildSquaresTableHtml() {
    let html = '<table class="hwcs-table hwcs-squares-table" aria-label="Таблица квадратов двузначных чисел">';
    html += '<thead><tr><th>Дес. \\ Ед.</th>';
    for (let u = 0; u <= 9; u++) {
      html += `<th data-sq-col="${u}">${u}</th>`;
    }
    html += '</tr></thead><tbody>';
    for (let t = 1; t <= 9; t++) {
      html += `<tr><th data-sq-row="${t}">${t}</th>`;
      for (let u = 0; u <= 9; u++) {
        const n = t * 10 + u;
        html += `<td data-sq-n="${n}" data-sq-row="${t}" data-sq-col="${u}">${n * n}</td>`;
      }
      html += '</tr>';
    }
    html += '</tbody></table>';
    return html;
  }

  function bindOgeRefInteractions(container) {
    // Быстрая навигация по разделам внутри drawer
    container.querySelectorAll('[data-hwcs-jump]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const targetId = btn.getAttribute('data-hwcs-jump');
        const target = container.querySelector(`[data-hwcs-anchor="${targetId}"]`);
        if (target && typeof target.scrollIntoView === 'function') {
          target.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
      });
    });

    // Подсветка строки, столбца и результата при клике по таблице квадратов
    const table = container.querySelector('.hwcs-squares-table');
    const readout = container.querySelector('[data-hwcs-sq-readout]');
    if (!table || !readout) return;
    table.querySelectorAll('td[data-sq-n]').forEach((cell) => {
      cell.addEventListener('click', () => {
        const n = Number(cell.getAttribute('data-sq-n'));
        const row = cell.getAttribute('data-sq-row');
        const col = cell.getAttribute('data-sq-col');
        table.querySelectorAll('.hwcs-sq-active, .hwcs-sq-cross').forEach((el) => {
          el.classList.remove('hwcs-sq-active', 'hwcs-sq-cross');
        });
        table.querySelectorAll(`[data-sq-row="${row}"], [data-sq-col="${col}"]`).forEach((el) => {
          el.classList.add('hwcs-sq-cross');
        });
        cell.classList.add('hwcs-sq-active');
        readout.textContent = `${n}² = ${n * n}   (и √${n * n} = ${n})`;
      });
    });
  }

  const LIBRARY = [
    {
      id: 'oge_math_ref',
      group: 'ОГЭ · Справочник',
      icon: '📋',
      title: 'Справочные материалы ОГЭ Математика',
      subtitle: 'Официальный справочник: Алгебра, таблица квадратов, Геометрия и тригонометрия',
      onMount: bindOgeRefInteractions,
      html: `
        <div class="hwcs-jump-nav" aria-label="Разделы справочника">
          <button type="button" class="hwcs-jump-btn" data-hwcs-jump="alg">Алгебра</button>
          <button type="button" class="hwcs-jump-btn" data-hwcs-jump="sq">Таблица квадратов</button>
          <button type="button" class="hwcs-jump-btn" data-hwcs-jump="geom">Геометрия</button>
          <button type="button" class="hwcs-jump-btn" data-hwcs-jump="areas">Площади фигур</button>
          <button type="button" class="hwcs-jump-btn" data-hwcs-jump="trig">Тригонометрия</button>
        </div>

        <div class="hwcs-part-badge" data-hwcs-anchor="alg">📘 АЛГЕБРА</div>

        <div class="hwcs-section">
          <h4>Квадратное уравнение и парабола</h4>
          <ul class="hwcs-formula-list">
            <li><strong>Корни квадратного уравнения:</strong> <span class="hwcs-math">x = \\dfrac{-b \\pm \\sqrt{D}}{2a}</span>, где <span class="hwcs-math">D = b^2 - 4ac</span>.</li>
            <li><strong>Разложение квадратного трёхчлена:</strong><br>
              • два корня <span class="hwcs-math">x_1, x_2</span>: <span class="hwcs-math">ax^2 + bx + c = a(x - x_1)(x - x_2)</span>;<br>
              • единственный корень <span class="hwcs-math">x_0</span>: <span class="hwcs-math">ax^2 + bx + c = a(x - x_0)^2</span>.
            </li>
            <li><strong>Абсцисса вершины параболы</strong> <span class="hwcs-math">y = ax^2 + bx + c</span>: <span class="hwcs-math">x_0 = -\\dfrac{b}{2a}</span>.</li>
          </ul>
        </div>

        <div class="hwcs-section">
          <h4>Арифметическая и геометрическая прогрессии</h4>
          <ul class="hwcs-formula-list">
            <li><strong><span class="hwcs-math">n</span>-й член арифметической прогрессии</strong> <span class="hwcs-math">(a_n)</span> с <span class="hwcs-math">a_1</span> и разностью <span class="hwcs-math">d</span>:<br><span class="hwcs-math">a_n = a_1 + d(n - 1)</span></li>
            <li><strong>Сумма первых <span class="hwcs-math">n</span> членов арифметической прогрессии:</strong><br><span class="hwcs-math">S_n = \\dfrac{(a_1 + a_n)n}{2}</span></li>
            <li><strong><span class="hwcs-math">n</span>-й член геометрической прогрессии</strong> <span class="hwcs-math">b_n</span> с <span class="hwcs-math">b_1</span> и знаменателем <span class="hwcs-math">q</span>:<br><span class="hwcs-math">b_n = b_1 \\cdot q^{n-1}</span></li>
            <li><strong>Сумма первых <span class="hwcs-math">n</span> членов геометрической прогрессии:</strong><br><span class="hwcs-math">S_n = \\dfrac{(q^n - 1)b_1}{q - 1}</span></li>
          </ul>
        </div>

        <div class="hwcs-section">
          <h4>ФСУ, квадратный корень и степени</h4>
          <div class="hwcs-grid-2">
            <div class="hwcs-mini-card">
              <strong>Формулы сокращённого умножения</strong>
              <div><span class="hwcs-math">(a + b)^2 = a^2 + 2ab + b^2</span></div>
              <div><span class="hwcs-math">(a - b)^2 = a^2 - 2ab + b^2</span></div>
              <div><span class="hwcs-math">a^2 - b^2 = (a - b)(a + b)</span></div>
            </div>
            <div class="hwcs-mini-card">
              <strong>Арифметический квадратный корень</strong>
              <div><span class="hwcs-math">\\sqrt{ab} = \\sqrt{a}\\cdot\\sqrt{b}</span> &nbsp;<span class="hwcs-note">(<span class="hwcs-math">a\\ge 0,\\ b\\ge 0</span>)</span></div>
              <div><span class="hwcs-math">\\sqrt{\\dfrac{a}{b}} = \\dfrac{\\sqrt{a}}{\\sqrt{b}}</span> &nbsp;<span class="hwcs-note">(<span class="hwcs-math">a\\ge 0,\\ b&gt;0</span>)</span></div>
            </div>
          </div>
          <div class="hwcs-mini-card" style="margin-top:10px;">
            <strong>Свойства степени при <span class="hwcs-math">a &gt; 0,\\ b &gt; 0</span></strong>
            <div class="hwcs-grid-3" style="gap:6px;margin-top:2px;">
              <div><span class="hwcs-math">a^{-n} = \\dfrac{1}{a^n}</span></div>
              <div><span class="hwcs-math">a^n \\cdot a^m = a^{n+m}</span></div>
              <div><span class="hwcs-math">\\dfrac{a^n}{a^m} = a^{n-m}</span></div>
              <div><span class="hwcs-math">(a^n)^m = a^{nm}</span></div>
              <div><span class="hwcs-math">(ab)^n = a^n \\cdot b^n</span></div>
              <div><span class="hwcs-math">\\left(\\dfrac{a}{b}\\right)^n = \\dfrac{a^n}{b^n}</span></div>
            </div>
          </div>
        </div>

        <div class="hwcs-section" data-hwcs-anchor="sq">
          <h4>Таблица квадратов двузначных чисел</h4>
          <div class="hwcs-table-wrap">${buildSquaresTableHtml()}</div>
          <div class="hwcs-sq-readout" data-hwcs-sq-readout>Нажмите на любое число в таблице, чтобы подсветить строку и столбец (например, 37² = 1369).</div>
        </div>

        <div class="hwcs-part-badge" data-hwcs-anchor="geom">📐 ГЕОМЕТРИЯ</div>

        <div class="hwcs-section">
          <h4>Сумма углов и средние линии</h4>
          <p style="margin:0 0 10px;">Сумма углов выпуклого <span class="hwcs-math">n</span>-угольника равна <span class="hwcs-math">180^\\circ(n - 2)</span>.</p>
          <div class="hwcs-grid-2">
            <div class="hwcs-mini-card">
              <svg viewBox="0 0 210 116" aria-label="Средняя линия треугольника ABC">
                <polygon points="26,96 184,96 118,16" fill="rgba(38,63,97,0.06)" stroke="#263f61" stroke-width="2.1"/>
                <line x1="72" y1="56" x2="151" y2="56" stroke="#b7464e" stroke-width="2.1"/>
                <line x1="44" y1="73" x2="54" y2="79" stroke="#263f61" stroke-width="1.6"/>
                <line x1="90" y1="33" x2="100" y2="39" stroke="#263f61" stroke-width="1.6"/>
                <line x1="128" y1="38" x2="138" y2="32" stroke="#263f61" stroke-width="1.5"/>
                <line x1="131" y1="42" x2="141" y2="36" stroke="#263f61" stroke-width="1.5"/>
                <line x1="161" y1="78" x2="171" y2="72" stroke="#263f61" stroke-width="1.5"/>
                <line x1="164" y1="82" x2="174" y2="76" stroke="#263f61" stroke-width="1.5"/>
                <text x="15" y="103" font-size="11" font-weight="700" fill="#1e293b">A</text>
                <text x="114" y="12" font-size="11" font-weight="700" fill="#1e293b">B</text>
                <text x="188" y="103" font-size="11" font-weight="700" fill="#1e293b">C</text>
                <text x="56" y="54" font-size="11" font-weight="700" fill="#b7464e">M</text>
                <text x="155" y="54" font-size="11" font-weight="700" fill="#b7464e">N</text>
              </svg>
              <strong>Средняя линия треугольника</strong>
              <div class="hwcs-note"><span class="hwcs-math">MN</span> — ср. лин., <span class="hwcs-math">MN \\parallel AC</span></div>
              <div><span class="hwcs-math">MN = \\dfrac{AC}{2}</span></div>
            </div>
            <div class="hwcs-mini-card">
              <svg viewBox="0 0 210 116" aria-label="Средняя линия трапеции ABCD">
                <polygon points="24,96 186,96 150,18 66,18" fill="rgba(38,63,97,0.06)" stroke="#263f61" stroke-width="2.1"/>
                <line x1="45" y1="57" x2="168" y2="57" stroke="#b7464e" stroke-width="2.1"/>
                <line x1="30" y1="74" x2="40" y2="79" stroke="#263f61" stroke-width="1.6"/>
                <line x1="51" y1="35" x2="61" y2="40" stroke="#263f61" stroke-width="1.6"/>
                <line x1="152" y1="38" x2="162" y2="33" stroke="#263f61" stroke-width="1.5"/>
                <line x1="154" y1="42" x2="164" y2="37" stroke="#263f61" stroke-width="1.5"/>
                <line x1="170" y1="77" x2="180" y2="72" stroke="#263f61" stroke-width="1.5"/>
                <line x1="172" y1="81" x2="182" y2="76" stroke="#263f61" stroke-width="1.5"/>
                <text x="14" y="103" font-size="11" font-weight="700" fill="#1e293b">A</text>
                <text x="53" y="16" font-size="11" font-weight="700" fill="#1e293b">B</text>
                <text x="153" y="16" font-size="11" font-weight="700" fill="#1e293b">C</text>
                <text x="189" y="103" font-size="11" font-weight="700" fill="#1e293b">D</text>
                <text x="29" y="56" font-size="11" font-weight="700" fill="#b7464e">M</text>
                <text x="172" y="56" font-size="11" font-weight="700" fill="#b7464e">N</text>
              </svg>
              <strong>Средняя линия трапеции</strong>
              <div class="hwcs-note"><span class="hwcs-math">BC \\parallel AD</span>, <span class="hwcs-math">MN</span> — ср. лин., <span class="hwcs-math">MN \\parallel AD</span></div>
              <div><span class="hwcs-math">MN = \\dfrac{BC + AD}{2}</span></div>
            </div>
          </div>
        </div>

        <div class="hwcs-section">
          <h4>Описанная и вписанная окружности правильного треугольника</h4>
          <div class="hwcs-grid-2">
            <div class="hwcs-mini-card">
              <svg viewBox="0 0 180 120" aria-label="Описанная окружность правильного треугольника">
                <circle cx="90" cy="62" r="46" fill="rgba(38,63,97,0.05)" stroke="#263f61" stroke-width="2"/>
                <polygon points="90,16 129.8,85 50.2,85" fill="rgba(37,99,235,0.06)" stroke="#263f61" stroke-width="2"/>
                <line x1="90" y1="62" x2="129.8" y2="85" stroke="#b7464e" stroke-width="2"/>
                <circle cx="90" cy="62" r="2.6" fill="#1e293b"/>
                <text x="104" y="68" font-size="11" font-weight="700" fill="#b7464e">R</text>
                <text x="115" y="49" font-size="11" font-weight="700" fill="#1e293b">a</text>
              </svg>
              <div><span class="hwcs-math">R = \\dfrac{a\\sqrt{3}}{3},\\quad S = \\dfrac{a^2\\sqrt{3}}{4}</span></div>
            </div>
            <div class="hwcs-mini-card">
              <svg viewBox="0 0 180 120" aria-label="Вписанная окружность правильного треугольника">
                <polygon points="90,22 135,100 45,100" fill="rgba(15,118,110,0.06)" stroke="#263f61" stroke-width="2"/>
                <circle cx="90" cy="74" r="26" fill="rgba(38,63,97,0.05)" stroke="#263f61" stroke-width="2"/>
                <line x1="90" y1="22" x2="90" y2="100" stroke="#2563eb" stroke-width="1.8" stroke-dasharray="4,3"/>
                <polyline points="90,92 98,92 98,100" fill="none" stroke="#2563eb" stroke-width="1.4"/>
                <line x1="90" y1="74" x2="67.5" y2="61" stroke="#b7464e" stroke-width="2"/>
                <circle cx="90" cy="74" r="2.6" fill="#1e293b"/>
                <text x="72" y="79" font-size="11" font-weight="700" fill="#b7464e">r</text>
                <text x="94" y="62" font-size="11" font-weight="700" fill="#2563eb">h</text>
                <text x="119" y="59" font-size="11" font-weight="700" fill="#1e293b">a</text>
              </svg>
              <div><span class="hwcs-math">r = \\dfrac{a\\sqrt{3}}{6},\\quad h = \\dfrac{a\\sqrt{3}}{2}</span></div>
            </div>
          </div>
        </div>

        <div class="hwcs-section">
          <h4>Теоремы синусов и косинусов, круг и окружность</h4>
          <div class="hwcs-grid-2">
            <div class="hwcs-mini-card">
              <svg viewBox="0 0 210 112" aria-label="Треугольник ABC со сторонами a, b, c">
                <polygon points="26,92 184,92 124,18" fill="rgba(38,63,97,0.06)" stroke="#263f61" stroke-width="2.1"/>
                <text x="15" y="98" font-size="11" font-weight="700" fill="#1e293b">A</text>
                <text x="120" y="13" font-size="11" font-weight="700" fill="#1e293b">B</text>
                <text x="188" y="98" font-size="11" font-weight="700" fill="#1e293b">C</text>
                <text x="64" y="50" font-size="11.5" font-weight="700" fill="#b7464e">c</text>
                <text x="159" y="51" font-size="11.5" font-weight="700" fill="#b7464e">a</text>
                <text x="102" y="106" font-size="11.5" font-weight="700" fill="#b7464e">b</text>
              </svg>
              <div class="hwcs-note">Для <span class="hwcs-math">\\triangle ABC</span> (<span class="hwcs-math">AB=c,\\ AC=b,\\ BC=a</span>):</div>
              <div><span class="hwcs-math">\\dfrac{a}{\\sin A} = \\dfrac{b}{\\sin B} = \\dfrac{c}{\\sin C} = 2R</span></div>
              <div><span class="hwcs-math">c^2 = a^2 + b^2 - 2ab\\cos C</span></div>
            </div>
            <div class="hwcs-mini-card">
              <svg viewBox="0 0 180 112" aria-label="Окружность радиуса r">
                <circle cx="90" cy="56" r="42" fill="rgba(38,63,97,0.06)" stroke="#263f61" stroke-width="2.1"/>
                <line x1="90" y1="56" x2="132" y2="56" stroke="#b7464e" stroke-width="2.1"/>
                <circle cx="90" cy="56" r="2.8" fill="#1e293b"/>
                <text x="108" y="49" font-size="11.5" font-weight="700" fill="#b7464e">r</text>
              </svg>
              <div>Длина окружности: <span class="hwcs-math">C = 2\\pi r</span></div>
              <div>Площадь круга: <span class="hwcs-math">S = \\pi r^2</span></div>
            </div>
          </div>
        </div>

        <div class="hwcs-section" data-hwcs-anchor="areas">
          <h4>Площади фигур</h4>
          <div class="hwcs-grid-2">
            <div class="hwcs-mini-card">
              <svg viewBox="0 0 210 106" aria-label="Параллелограмм">
                <polygon points="28,84 150,84 182,22 60,22" fill="rgba(38,63,97,0.06)" stroke="#263f61" stroke-width="2.1"/>
                <line x1="60" y1="22" x2="60" y2="84" stroke="#b7464e" stroke-width="1.9" stroke-dasharray="4,3"/>
                <polyline points="60,75 69,75 69,84" fill="none" stroke="#b7464e" stroke-width="1.4"/>
                <path d="M 48 84 A 20 20 0 0 0 37.2 66.2" fill="none" stroke="#0f766e" stroke-width="1.8"/>
                <text x="88" y="99" font-size="11.5" font-weight="700" fill="#1e293b">a</text>
                <text x="34" y="49" font-size="11.5" font-weight="700" fill="#1e293b">b</text>
                <text x="64" y="56" font-size="10.5" font-weight="700" fill="#b7464e">hₐ</text>
                <text x="48" y="76" font-size="10.5" font-weight="700" fill="#0f766e">γ</text>
              </svg>
              <strong>Параллелограмм</strong>
              <div><span class="hwcs-math">S = ah_a = ab\\sin\\gamma</span></div>
            </div>
            <div class="hwcs-mini-card">
              <svg viewBox="0 0 210 106" aria-label="Треугольник">
                <polygon points="28,84 182,84 80,20" fill="rgba(37,99,235,0.06)" stroke="#263f61" stroke-width="2.1"/>
                <line x1="80" y1="20" x2="80" y2="84" stroke="#b7464e" stroke-width="1.9" stroke-dasharray="4,3"/>
                <polyline points="80,75 89,75 89,84" fill="none" stroke="#b7464e" stroke-width="1.4"/>
                <path d="M 48 84 A 20 20 0 0 0 40.6 68.5" fill="none" stroke="#0f766e" stroke-width="1.8"/>
                <text x="104" y="99" font-size="11.5" font-weight="700" fill="#1e293b">a</text>
                <text x="43" y="48" font-size="11.5" font-weight="700" fill="#1e293b">b</text>
                <text x="85" y="56" font-size="10.5" font-weight="700" fill="#b7464e">hₐ</text>
                <text x="50" y="78" font-size="10.5" font-weight="700" fill="#0f766e">γ</text>
              </svg>
              <strong>Треугольник</strong>
              <div><span class="hwcs-math">S = \\tfrac{1}{2}ah_a = \\tfrac{1}{2}ab\\sin\\gamma</span></div>
            </div>
            <div class="hwcs-mini-card">
              <svg viewBox="0 0 210 106" aria-label="Трапеция">
                <polygon points="28,84 182,84 144,22 64,22" fill="rgba(15,118,110,0.06)" stroke="#263f61" stroke-width="2.1"/>
                <line x1="64" y1="22" x2="64" y2="84" stroke="#b7464e" stroke-width="1.9" stroke-dasharray="4,3"/>
                <polyline points="64,75 73,75 73,84" fill="none" stroke="#b7464e" stroke-width="1.4"/>
                <text x="101" y="16" font-size="11.5" font-weight="700" fill="#1e293b">b</text>
                <text x="101" y="99" font-size="11.5" font-weight="700" fill="#1e293b">a</text>
                <text x="69" y="57" font-size="11.5" font-weight="700" fill="#b7464e">h</text>
              </svg>
              <strong>Трапеция</strong>
              <div><span class="hwcs-math">S = \\dfrac{a + b}{2} \\cdot h</span></div>
            </div>
            <div class="hwcs-mini-card">
              <svg viewBox="0 0 210 106" aria-label="Ромб с диагоналями d1 и d2">
                <polygon points="105,14 176,53 105,92 34,53" fill="rgba(183,70,78,0.06)" stroke="#263f61" stroke-width="2.1"/>
                <line x1="34" y1="53" x2="176" y2="53" stroke="#b7464e" stroke-width="1.8" stroke-dasharray="4,3"/>
                <line x1="105" y1="14" x2="105" y2="92" stroke="#2563eb" stroke-width="1.8" stroke-dasharray="4,3"/>
                <text x="68" y="48" font-size="11" font-weight="700" fill="#b7464e">d₁</text>
                <text x="110" y="74" font-size="11" font-weight="700" fill="#2563eb">d₂</text>
              </svg>
              <strong>Ромб</strong>
              <div class="hwcs-note"><span class="hwcs-math">d_1, d_2</span> — диагонали</div>
              <div><span class="hwcs-math">S = \\tfrac{1}{2}d_1 d_2</span></div>
            </div>
          </div>
        </div>

        <div class="hwcs-section" data-hwcs-anchor="trig">
          <h4>Прямоугольный треугольник и тригонометрия</h4>
          <div class="hwcs-grid-2">
            <div class="hwcs-mini-card">
              <svg viewBox="0 0 190 116" aria-label="Прямоугольный треугольник с углом α">
                <polygon points="44,96 140,96 140,20" fill="rgba(38,63,97,0.06)" stroke="#263f61" stroke-width="2.1"/>
                <polyline points="129,96 129,85 140,85" fill="none" stroke="#b7464e" stroke-width="1.6"/>
                <path d="M 68 96 A 24 24 0 0 0 62.8 81.1" fill="none" stroke="#0f766e" stroke-width="1.9"/>
                <text x="89" y="110" font-size="11.5" font-weight="700" fill="#1e293b">b</text>
                <text x="146" y="61" font-size="11.5" font-weight="700" fill="#1e293b">a</text>
                <text x="81" y="51" font-size="11.5" font-weight="700" fill="#b7464e">c</text>
                <text x="72" y="90" font-size="11" font-weight="700" fill="#0f766e">α</text>
              </svg>
            </div>
            <div class="hwcs-mini-card" style="justify-content:center;">
              <div><span class="hwcs-math">\\sin\\alpha = \\dfrac{a}{c},\\quad \\cos\\alpha = \\dfrac{b}{c},\\quad \\operatorname{tg}\\alpha = \\dfrac{a}{b}</span></div>
              <div style="margin-top:6px;"><strong>Теорема Пифагора:</strong> <span class="hwcs-math">a^2 + b^2 = c^2</span></div>
              <div><strong>Основное тождество:</strong> <span class="hwcs-math">\\sin^2\\alpha + \\cos^2\\alpha = 1</span></div>
            </div>
          </div>
          <div style="margin-top:12px;">
            <strong style="display:block;margin-bottom:6px;font-size:0.88rem;">Некоторые значения тригонометрических функций</strong>
            <div class="hwcs-table-wrap">
              <table class="hwcs-table">
                <thead>
                  <tr>
                    <th><span class="hwcs-math">\\alpha</span></th>
                    <th>0°</th>
                    <th>30°</th>
                    <th>45°</th>
                    <th>60°</th>
                    <th>90°</th>
                    <th>180°</th>
                    <th>270°</th>
                    <th>360°</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td><strong><span class="hwcs-math">\\sin\\alpha</span></strong></td>
                    <td><span class="hwcs-math">0</span></td>
                    <td><span class="hwcs-math">\\tfrac{1}{2}</span></td>
                    <td><span class="hwcs-math">\\tfrac{\\sqrt{2}}{2}</span></td>
                    <td><span class="hwcs-math">\\tfrac{\\sqrt{3}}{2}</span></td>
                    <td><span class="hwcs-math">1</span></td>
                    <td><span class="hwcs-math">0</span></td>
                    <td><span class="hwcs-math">-1</span></td>
                    <td><span class="hwcs-math">0</span></td>
                  </tr>
                  <tr>
                    <td><strong><span class="hwcs-math">\\cos\\alpha</span></strong></td>
                    <td><span class="hwcs-math">1</span></td>
                    <td><span class="hwcs-math">\\tfrac{\\sqrt{3}}{2}</span></td>
                    <td><span class="hwcs-math">\\tfrac{\\sqrt{2}}{2}</span></td>
                    <td><span class="hwcs-math">\\tfrac{1}{2}</span></td>
                    <td><span class="hwcs-math">0</span></td>
                    <td><span class="hwcs-math">-1</span></td>
                    <td><span class="hwcs-math">0</span></td>
                    <td><span class="hwcs-math">1</span></td>
                  </tr>
                  <tr>
                    <td><strong><span class="hwcs-math">\\operatorname{tg}\\alpha</span></strong></td>
                    <td><span class="hwcs-math">0</span></td>
                    <td><span class="hwcs-math">\\tfrac{\\sqrt{3}}{3}</span></td>
                    <td><span class="hwcs-math">1</span></td>
                    <td><span class="hwcs-math">\\sqrt{3}</span></td>
                    <td>—</td>
                    <td><span class="hwcs-math">0</span></td>
                    <td>—</td>
                    <td><span class="hwcs-math">0</span></td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </div>
      `
    },
    {
      id: 'trig_circle',
      group: 'Тригонометрия',
      icon: '🧭',
      title: 'Тригонометрическая окружность',
      subtitle: 'Интерактивный круг, углы, знаки по четвертям и таблица 0°–90°',
      mountWidget: 'trig_circle',
      html: `
        <div class="hwcs-section">
          <h4>🧭 Интерактивная единичная окружность</h4>
          <div data-hwcs-widget="trig_circle"></div>
        </div>
        <div class="hwcs-section">
          <h4>📊 Таблица основных значений</h4>
          <div class="hwcs-table-wrap">
            <table class="hwcs-table">
              <thead>
                <tr>
                  <th>Функция</th>
                  <th>0° (0)</th>
                  <th>30° (π/6)</th>
                  <th>45° (π/4)</th>
                  <th>60° (π/3)</th>
                  <th>90° (π/2)</th>
                </tr>
              </thead>
              <tbody>
                <tr><td><strong><span class="hwcs-math">\\sin\\alpha</span></strong></td><td><span class="hwcs-math">0</span></td><td><span class="hwcs-math">\\tfrac{1}{2}</span></td><td><span class="hwcs-math">\\tfrac{\\sqrt{2}}{2}</span></td><td><span class="hwcs-math">\\tfrac{\\sqrt{3}}{2}</span></td><td><span class="hwcs-math">1</span></td></tr>
                <tr><td><strong><span class="hwcs-math">\\cos\\alpha</span></strong></td><td><span class="hwcs-math">1</span></td><td><span class="hwcs-math">\\tfrac{\\sqrt{3}}{2}</span></td><td><span class="hwcs-math">\\tfrac{\\sqrt{2}}{2}</span></td><td><span class="hwcs-math">\\tfrac{1}{2}</span></td><td><span class="hwcs-math">0</span></td></tr>
                <tr><td><strong><span class="hwcs-math">\\operatorname{tg}\\alpha</span></strong></td><td><span class="hwcs-math">0</span></td><td><span class="hwcs-math">\\tfrac{\\sqrt{3}}{3}</span></td><td><span class="hwcs-math">1</span></td><td><span class="hwcs-math">\\sqrt{3}</span></td><td>—</td></tr>
                <tr><td><strong><span class="hwcs-math">\\operatorname{ctg}\\alpha</span></strong></td><td>—</td><td><span class="hwcs-math">\\sqrt{3}</span></td><td><span class="hwcs-math">1</span></td><td><span class="hwcs-math">\\tfrac{\\sqrt{3}}{3}</span></td><td><span class="hwcs-math">0</span></td></tr>
              </tbody>
            </table>
          </div>
          <p class="hwcs-note" style="margin-top:8px;">Перевод: <span class="hwcs-math">180^\\circ = \\pi\\text{ рад}</span>, &nbsp;<span class="hwcs-math">\\alpha_{\\text{рад}} = \\alpha^\\circ \\cdot \\tfrac{\\pi}{180^\\circ}</span>.</p>
        </div>
        <div class="hwcs-section">
          <h4>± Знаки функций по четвертям</h4>
          <div class="hwcs-grid-2">
            <div class="hwcs-mini-card"><strong>I четверть (0; π/2)</strong><div>sin: <b>+</b> · cos: <b>+</b> · tg/ctg: <b>+</b></div></div>
            <div class="hwcs-mini-card"><strong>II четверть (π/2; π)</strong><div>sin: <b>+</b> · cos: <b>−</b> · tg/ctg: <b>−</b></div></div>
            <div class="hwcs-mini-card"><strong>III четверть (π; 3π/2)</strong><div>sin: <b>−</b> · cos: <b>−</b> · tg/ctg: <b>+</b></div></div>
            <div class="hwcs-mini-card"><strong>IV четверть (3π/2; 2π)</strong><div>sin: <b>−</b> · cos: <b>+</b> · tg/ctg: <b>−</b></div></div>
          </div>
        </div>
      `
    },
    {
      id: 'trig_formulas',
      group: 'Тригонометрия',
      icon: '∿',
      title: 'Формулы тригонометрии',
      subtitle: 'Тождества, приведение, двойной угол, суммы и корни уравнений',
      html: `
        <div class="hwcs-section">
          <h4>1. Основные тождества</h4>
          <ul class="hwcs-formula-list">
            <li><span class="hwcs-math">\\sin^2\\alpha + \\cos^2\\alpha = 1</span></li>
            <li><span class="hwcs-math">\\operatorname{tg}\\alpha = \\dfrac{\\sin\\alpha}{\\cos\\alpha},\\quad \\operatorname{ctg}\\alpha = \\dfrac{\\cos\\alpha}{\\sin\\alpha},\\quad \\operatorname{tg}\\alpha\\cdot\\operatorname{ctg}\\alpha = 1</span></li>
            <li><span class="hwcs-math">1 + \\operatorname{tg}^2\\alpha = \\dfrac{1}{\\cos^2\\alpha},\\quad 1 + \\operatorname{ctg}^2\\alpha = \\dfrac{1}{\\sin^2\\alpha}</span></li>
          </ul>
        </div>
        <div class="hwcs-section">
          <h4>2. Двойной угол и понижение степени</h4>
          <ul class="hwcs-formula-list">
            <li><span class="hwcs-math">\\sin 2\\alpha = 2\\sin\\alpha\\cos\\alpha</span></li>
            <li><span class="hwcs-math">\\cos 2\\alpha = \\cos^2\\alpha - \\sin^2\\alpha = 2\\cos^2\\alpha - 1 = 1 - 2\\sin^2\\alpha</span></li>
            <li><span class="hwcs-math">\\operatorname{tg} 2\\alpha = \\dfrac{2\\operatorname{tg}\\alpha}{1 - \\operatorname{tg}^2\\alpha}</span></li>
            <li><span class="hwcs-math">\\sin^2\\alpha = \\dfrac{1 - \\cos 2\\alpha}{2},\\quad \\cos^2\\alpha = \\dfrac{1 + \\cos 2\\alpha}{2}</span></li>
          </ul>
        </div>
        <div class="hwcs-section">
          <h4>3. Сумма и разность углов</h4>
          <ul class="hwcs-formula-list">
            <li><span class="hwcs-math">\\sin(\\alpha \\pm \\beta) = \\sin\\alpha\\cos\\beta \\pm \\cos\\alpha\\sin\\beta</span></li>
            <li><span class="hwcs-math">\\cos(\\alpha \\pm \\beta) = \\cos\\alpha\\cos\\beta \\mp \\sin\\alpha\\sin\\beta</span></li>
            <li><span class="hwcs-math">\\operatorname{tg}(\\alpha \\pm \\beta) = \\dfrac{\\operatorname{tg}\\alpha \\pm \\operatorname{tg}\\beta}{1 \\mp \\operatorname{tg}\\alpha\\operatorname{tg}\\beta}</span></li>
          </ul>
        </div>
        <div class="hwcs-section">
          <h4>4. Формулы приведения (правило 2 шагов)</h4>
          <p class="hwcs-note"><strong>Шаг 1:</strong> от вертикальной оси (<span class="hwcs-math">\\tfrac{\\pi}{2}, \\tfrac{3\\pi}{2}</span>) меняем <span class="hwcs-math">\\sin\\leftrightarrow\\cos</span>, <span class="hwcs-math">\\operatorname{tg}\\leftrightarrow\\operatorname{ctg}</span>. От горизонтальной (<span class="hwcs-math">\\pi, 2\\pi</span>) — название сохраняем.</p>
          <p class="hwcs-note" style="margin-top:6px;"><strong>Шаг 2:</strong> ставим знак <strong>исходной</strong> функции в той четверти, куда попал угол (считая <span class="hwcs-math">\\alpha</span> острым).</p>
        </div>
        <div class="hwcs-section">
          <h4>5. Простейшие уравнения</h4>
          <ul class="hwcs-formula-list">
            <li><span class="hwcs-math">\\sin x = a \\Rightarrow x = (-1)^k \\arcsin a + \\pi k,\\ k\\in\\mathbb{Z}</span></li>
            <li><span class="hwcs-math">\\cos x = a \\Rightarrow x = \\pm\\arccos a + 2\\pi k,\\ k\\in\\mathbb{Z}</span></li>
            <li><span class="hwcs-math">\\operatorname{tg} x = a \\Rightarrow x = \\operatorname{arctg} a + \\pi k,\\ k\\in\\mathbb{Z}</span></li>
            <li><span class="hwcs-math">\\operatorname{ctg} x = a \\Rightarrow x = \\operatorname{arcctg} a + \\pi k,\\ k\\in\\mathbb{Z}</span></li>
          </ul>
        </div>
      `
    },
    {
      id: 'planimetry',
      group: 'Геометрия',
      icon: '📐',
      title: 'Планиметрия: площади и теоремы',
      subtitle: 'Треугольники, четырёхугольники, окружность, углы и чертежи',
      html: `
        <div class="hwcs-section">
          <h4>1. Треугольник</h4>
          <div class="hwcs-grid-2">
            <div class="hwcs-mini-card">
              <svg viewBox="0 0 220 112" aria-label="Треугольник с высотой">
                <polygon points="26,92 192,92 84,18" fill="rgba(38,63,97,0.08)" stroke="#263f61" stroke-width="2.2"/>
                <line x1="84" y1="18" x2="84" y2="92" stroke="#b7464e" stroke-width="2" stroke-dasharray="4,3"/>
                <polyline points="84,82 94,82 94,92" fill="none" stroke="#b7464e" stroke-width="1.6"/>
                <text x="112" y="106" font-size="11.5" font-weight="700" fill="#1e293b">a</text>
                <text x="148" y="48" font-size="11.5" font-weight="700" fill="#1e293b">b</text>
                <text x="43" y="51" font-size="11.5" font-weight="700" fill="#1e293b">c</text>
                <text x="90" y="60" font-size="11.5" font-weight="700" fill="#b7464e">h</text>
              </svg>
              <strong>Площадь и радиусы</strong>
              <div><span class="hwcs-math">S = \\tfrac{1}{2}ah = \\tfrac{1}{2}ab\\sin\\gamma</span></div>
              <div><span class="hwcs-math">S = \\sqrt{p(p-a)(p-b)(p-c)},\\ p=\\tfrac{a+b+c}{2}</span></div>
              <div><span class="hwcs-math">S = pr,\\quad S = \\dfrac{abc}{4R}</span></div>
            </div>
            <div class="hwcs-mini-card">
              <svg viewBox="0 0 220 112" aria-label="Прямоугольный треугольник">
                <polygon points="44,92 164,92 164,20" fill="rgba(37,99,235,0.07)" stroke="#263f61" stroke-width="2.2"/>
                <polyline points="152,92 152,80 164,80" fill="none" stroke="#b7464e" stroke-width="1.8"/>
                <path d="M 68 92 A 24 24 0 0 0 64.5 79.6" fill="none" stroke="#0f766e" stroke-width="2"/>
                <text x="102" y="106" font-size="11.5" font-weight="700" fill="#1e293b">a</text>
                <text x="171" y="60" font-size="11.5" font-weight="700" fill="#1e293b">b</text>
                <text x="94" y="48" font-size="11.5" font-weight="700" fill="#b7464e">c</text>
                <text x="73" y="87" font-size="11" font-weight="700" fill="#0f766e">α</text>
              </svg>
              <strong>Прямоугольный треугольник</strong>
              <div><span class="hwcs-math">c^2 = a^2 + b^2,\\quad S = \\tfrac{1}{2}ab</span></div>
              <div><span class="hwcs-math">\\sin\\alpha=\\tfrac{b}{c},\\ \\cos\\alpha=\\tfrac{a}{c},\\ \\operatorname{tg}\\alpha=\\tfrac{b}{a}</span></div>
              <div><span class="hwcs-math">R = \\tfrac{c}{2},\\quad r = \\dfrac{a+b-c}{2}</span></div>
            </div>
          </div>
          <ul class="hwcs-formula-list" style="margin-top:10px;">
            <li><strong>Теорема синусов:</strong> <span class="hwcs-math">\\dfrac{a}{\\sin\\alpha} = \\dfrac{b}{\\sin\\beta} = \\dfrac{c}{\\sin\\gamma} = 2R</span></li>
            <li><strong>Теорема косинусов:</strong> <span class="hwcs-math">c^2 = a^2 + b^2 - 2ab\\cos\\gamma</span></li>
            <li><strong>Равносторонний (сторона a):</strong> <span class="hwcs-math">h = \\dfrac{a\\sqrt{3}}{2},\\quad S = \\dfrac{a^2\\sqrt{3}}{4},\\quad R = \\dfrac{a}{\\sqrt{3}},\\quad r = \\dfrac{a}{2\\sqrt{3}}</span></li>
          </ul>
        </div>
        <div class="hwcs-section">
          <h4>2. Четырёхугольники</h4>
          <div class="hwcs-grid-2">
            <div class="hwcs-mini-card">
              <svg viewBox="0 0 220 96" aria-label="Трапеция">
                <polygon points="62,20 154,20 190,78 28,78" fill="rgba(15,118,110,0.08)" stroke="#263f61" stroke-width="2.2"/>
                <line x1="62" y1="20" x2="62" y2="78" stroke="#b7464e" stroke-width="2" stroke-dasharray="4,3"/>
                <line x1="45" y1="49" x2="172" y2="49" stroke="#2563eb" stroke-width="1.6" stroke-dasharray="5,3"/>
                <text x="108" y="15" font-size="11" font-weight="700" fill="#1e293b">a</text>
                <text x="108" y="92" font-size="11" font-weight="700" fill="#1e293b">b</text>
                <text x="67" y="64" font-size="11" font-weight="700" fill="#b7464e">h</text>
                <text x="115" y="45" font-size="10.5" font-weight="700" fill="#2563eb">m</text>
              </svg>
              <strong>Трапеция</strong>
              <div><span class="hwcs-math">m = \\dfrac{a+b}{2},\\quad S = \\dfrac{a+b}{2}\\cdot h</span></div>
            </div>
            <div class="hwcs-mini-card">
              <svg viewBox="0 0 220 96" aria-label="Ромб с диагоналями">
                <polygon points="110,14 182,48 110,82 38,48" fill="rgba(183,70,78,0.07)" stroke="#263f61" stroke-width="2.2"/>
                <line x1="38" y1="48" x2="182" y2="48" stroke="#b7464e" stroke-width="1.8" stroke-dasharray="4,3"/>
                <line x1="110" y1="14" x2="110" y2="82" stroke="#2563eb" stroke-width="1.8" stroke-dasharray="4,3"/>
                <text x="148" y="43" font-size="10.5" font-weight="700" fill="#b7464e">d₁</text>
                <text x="115" y="34" font-size="10.5" font-weight="700" fill="#2563eb">d₂</text>
              </svg>
              <strong>Ромб / параллелограмм</strong>
              <div><span class="hwcs-math">S_{\\text{паралл}} = ah = ab\\sin\\alpha</span></div>
              <div><span class="hwcs-math">S_{\\text{ромб}} = \\tfrac{1}{2}d_1 d_2 = a^2\\sin\\alpha</span></div>
            </div>
          </div>
          <p class="hwcs-note" style="margin-top:8px;">Для любого выпуклого четырёхугольника: <span class="hwcs-math">S = \\tfrac{1}{2}d_1 d_2\\sin\\varphi</span>. Сумма углов n-угольника: <span class="hwcs-math">180^\\circ(n-2)</span>.</p>
        </div>
        <div class="hwcs-section">
          <h4>3. Окружность и углы</h4>
          <div class="hwcs-grid-2">
            <div class="hwcs-mini-card">
              <svg viewBox="0 0 220 104" aria-label="Вписанный и центральный угол">
                <circle cx="110" cy="52" r="40" fill="rgba(38,63,97,0.06)" stroke="#263f61" stroke-width="2.1"/>
                <circle cx="110" cy="52" r="2.8" fill="#1e293b"/>
                <polyline points="79,77 110,52 141,77" fill="none" stroke="#b7464e" stroke-width="2"/>
                <polyline points="79,77 110,12 141,77" fill="none" stroke="#2563eb" stroke-width="2"/>
                <text x="113" y="48" font-size="10.5" font-weight="700" fill="#1e293b">O</text>
                <text x="104" y="68" font-size="10" font-weight="700" fill="#b7464e">2α</text>
                <text x="106" y="30" font-size="10" font-weight="700" fill="#2563eb">α</text>
              </svg>
              <strong>Углы и дуги</strong>
              <div><span class="hwcs-math">\\angle_{\\text{впис}} = \\tfrac{1}{2}\\smile\\!AB = \\tfrac{1}{2}\\angle_{\\text{центр}}</span></div>
              <div><span class="hwcs-math">C = 2\\pi R,\\quad S = \\pi R^2</span></div>
            </div>
            <div class="hwcs-mini-card">
              <strong>Вписанный и описанный 4-угольник</strong>
              <ul class="hwcs-formula-list">
                <li><strong>Вписан в окружность:</strong> <span class="hwcs-math">\\angle A + \\angle C = 180^\\circ</span></li>
                <li><strong>Описан около окружности:</strong> <span class="hwcs-math">AB + CD = BC + AD</span></li>
                <li><strong>Касательная и секущая:</strong> <span class="hwcs-math">AK^2 = AB \\cdot AC</span></li>
              </ul>
            </div>
          </div>
        </div>
      `
    },
    {
      id: 'stereometry',
      group: 'Геометрия',
      icon: '🧊',
      title: 'Стереометрия: объёмы и площади',
      subtitle: 'Призма, пирамида, параллелепипед, цилиндр, конус, шар и подобие',
      html: `
        <div class="hwcs-section">
          <h4>1. Многогранники</h4>
          <div class="hwcs-grid-2">
            <div class="hwcs-mini-card">
              <svg viewBox="0 0 220 120" aria-label="Прямоугольный параллелепипед">
                <polygon points="46,34 134,34 168,16 80,16" fill="rgba(38,63,97,0.08)" stroke="#263f61" stroke-width="2"/>
                <line x1="46" y1="34" x2="46" y2="96" stroke="#263f61" stroke-width="2"/>
                <line x1="134" y1="34" x2="134" y2="96" stroke="#263f61" stroke-width="2"/>
                <line x1="168" y1="16" x2="168" y2="78" stroke="#263f61" stroke-width="2"/>
                <line x1="80" y1="16" x2="80" y2="78" stroke="#94a3b8" stroke-width="1.5" stroke-dasharray="4,3"/>
                <line x1="46" y1="96" x2="134" y2="96" stroke="#263f61" stroke-width="2"/>
                <line x1="134" y1="96" x2="168" y2="78" stroke="#263f61" stroke-width="2"/>
                <line x1="46" y1="96" x2="80" y2="78" stroke="#94a3b8" stroke-width="1.5" stroke-dasharray="4,3"/>
                <line x1="80" y1="78" x2="168" y2="78" stroke="#94a3b8" stroke-width="1.5" stroke-dasharray="4,3"/>
                <line x1="46" y1="96" x2="168" y2="16" stroke="#b7464e" stroke-width="2" stroke-dasharray="5,3"/>
                <text x="88" y="111" font-size="11" font-weight="700" fill="#1e293b">a</text>
                <text x="155" y="95" font-size="11" font-weight="700" fill="#1e293b">b</text>
                <text x="174" y="52" font-size="11" font-weight="700" fill="#1e293b">c</text>
                <text x="112" y="61" font-size="11" font-weight="700" fill="#b7464e">d</text>
              </svg>
              <strong>Параллелепипед</strong>
              <div><span class="hwcs-math">V = abc</span></div>
              <div><span class="hwcs-math">S_{\\text{полн}} = 2(ab+bc+ac)</span></div>
              <div><span class="hwcs-math">d^2 = a^2 + b^2 + c^2</span></div>
            </div>
            <div class="hwcs-mini-card">
              <svg viewBox="0 0 220 120" aria-label="Прямая призма">
                <polygon points="56,30 150,22 128,46" fill="rgba(38,63,97,0.08)" stroke="#263f61" stroke-width="2"/>
                <line x1="56" y1="30" x2="56" y2="92" stroke="#263f61" stroke-width="2"/>
                <line x1="128" y1="46" x2="128" y2="106" stroke="#263f61" stroke-width="2"/>
                <line x1="150" y1="22" x2="150" y2="82" stroke="#263f61" stroke-width="2"/>
                <line x1="56" y1="92" x2="128" y2="106" stroke="#263f61" stroke-width="2"/>
                <line x1="128" y1="106" x2="150" y2="82" stroke="#263f61" stroke-width="2"/>
                <line x1="56" y1="92" x2="150" y2="82" stroke="#94a3b8" stroke-width="1.5" stroke-dasharray="4,3"/>
                <line x1="176" y1="22" x2="176" y2="82" stroke="#b7464e" stroke-width="2"/>
                <text x="183" y="56" font-size="11" font-weight="700" fill="#b7464e">h</text>
                <text x="74" y="114" font-size="10.5" font-weight="700" fill="#1e293b">S_осн</text>
              </svg>
              <strong>Прямая призма</strong>
              <div><span class="hwcs-math">V = S_{\\text{осн}}\\cdot h</span></div>
              <div><span class="hwcs-math">S_{\\text{бок}} = P_{\\text{осн}}\\cdot h</span></div>
              <div><span class="hwcs-math">S_{\\text{полн}} = S_{\\text{бок}} + 2S_{\\text{осн}}</span></div>
            </div>
            <div class="hwcs-mini-card">
              <svg viewBox="0 0 220 120" aria-label="Правильная пирамида">
                <line x1="44" y1="98" x2="134" y2="98" stroke="#263f61" stroke-width="2"/>
                <line x1="134" y1="98" x2="172" y2="76" stroke="#263f61" stroke-width="2"/>
                <line x1="44" y1="98" x2="82" y2="76" stroke="#94a3b8" stroke-width="1.5" stroke-dasharray="4,3"/>
                <line x1="82" y1="76" x2="172" y2="76" stroke="#94a3b8" stroke-width="1.5" stroke-dasharray="4,3"/>
                <line x1="108" y1="16" x2="44" y2="98" stroke="#263f61" stroke-width="2"/>
                <line x1="108" y1="16" x2="134" y2="98" stroke="#263f61" stroke-width="2"/>
                <line x1="108" y1="16" x2="172" y2="76" stroke="#263f61" stroke-width="2"/>
                <line x1="108" y1="16" x2="82" y2="76" stroke="#94a3b8" stroke-width="1.4" stroke-dasharray="4,3"/>
                <line x1="108" y1="16" x2="108" y2="87" stroke="#b7464e" stroke-width="2" stroke-dasharray="4,3"/>
                <line x1="108" y1="16" x2="153" y2="87" stroke="#2563eb" stroke-width="2"/>
                <text x="104" y="12" font-size="10.5" font-weight="700" fill="#1e293b">S</text>
                <text x="95" y="60" font-size="11" font-weight="700" fill="#b7464e">h</text>
                <text x="140" y="62" font-size="11" font-weight="700" fill="#2563eb">ℓ</text>
              </svg>
              <strong>Пирамида</strong>
              <div><span class="hwcs-math">V = \\tfrac{1}{3} S_{\\text{осн}}\\cdot h</span></div>
              <div><span class="hwcs-math">S_{\\text{бок (прав.)}} = \\tfrac{1}{2} P_{\\text{осн}}\\cdot \\ell</span></div>
            </div>
            <div class="hwcs-mini-card">
              <strong>Закон подобия (в k раз)</strong>
              <div>Длины → в <span class="hwcs-math">k</span> раз</div>
              <div>Площади → в <span class="hwcs-math">k^2</span> раз</div>
              <div>Объёмы → в <span class="hwcs-math">k^3</span> раз</div>
              <div class="hwcs-note">Куб со стороной <span class="hwcs-math">a</span>: <span class="hwcs-math">V=a^3</span>, <span class="hwcs-math">S=6a^2</span>, <span class="hwcs-math">d=a\\sqrt{3}</span>.</div>
            </div>
          </div>
        </div>
        <div class="hwcs-section">
          <h4>2. Тела вращения</h4>
          <div class="hwcs-grid-2">
            <div class="hwcs-mini-card">
              <svg viewBox="0 0 220 118" aria-label="Цилиндр">
                <ellipse cx="110" cy="28" rx="52" ry="12" fill="rgba(38,63,97,0.08)" stroke="#263f61" stroke-width="2"/>
                <path d="M58,28 L58,90 A52,12 0 0,0 162,90 L162,28" fill="rgba(38,63,97,0.04)" stroke="#263f61" stroke-width="2"/>
                <path d="M58,90 A52,12 0 0,1 162,90" fill="none" stroke="#94a3b8" stroke-width="1.5" stroke-dasharray="4,3"/>
                <line x1="110" y1="28" x2="110" y2="90" stroke="#b7464e" stroke-width="2" stroke-dasharray="4,3"/>
                <line x1="110" y1="90" x2="162" y2="90" stroke="#2563eb" stroke-width="2"/>
                <text x="98" y="64" font-size="11" font-weight="700" fill="#b7464e">h</text>
                <text x="134" y="108" font-size="11" font-weight="700" fill="#2563eb">R</text>
              </svg>
              <strong>Цилиндр</strong>
              <div><span class="hwcs-math">V = \\pi R^2 h</span></div>
              <div><span class="hwcs-math">S_{\\text{бок}} = 2\\pi Rh,\\ S_{\\text{полн}} = 2\\pi R(R+h)</span></div>
            </div>
            <div class="hwcs-mini-card">
              <svg viewBox="0 0 220 118" aria-label="Конус">
                <path d="M56,92 A54,13 0 0,0 164,92" fill="rgba(38,63,97,0.06)" stroke="#263f61" stroke-width="2"/>
                <path d="M56,92 A54,13 0 0,1 164,92" fill="none" stroke="#94a3b8" stroke-width="1.5" stroke-dasharray="4,3"/>
                <line x1="110" y1="16" x2="56" y2="92" stroke="#263f61" stroke-width="2"/>
                <line x1="110" y1="16" x2="164" y2="92" stroke="#263f61" stroke-width="2"/>
                <line x1="110" y1="16" x2="110" y2="92" stroke="#b7464e" stroke-width="2" stroke-dasharray="4,3"/>
                <line x1="110" y1="92" x2="164" y2="92" stroke="#2563eb" stroke-width="2"/>
                <text x="98" y="62" font-size="11" font-weight="700" fill="#b7464e">h</text>
                <text x="135" y="109" font-size="11" font-weight="700" fill="#2563eb">R</text>
                <text x="145" y="50" font-size="11" font-weight="700" fill="#263f61">l</text>
              </svg>
              <strong>Конус</strong>
              <div><span class="hwcs-math">V = \\tfrac{1}{3}\\pi R^2 h,\\ l = \\sqrt{R^2+h^2}</span></div>
              <div><span class="hwcs-math">S_{\\text{бок}} = \\pi Rl,\\ S_{\\text{полн}} = \\pi R(R+l)</span></div>
            </div>
            <div class="hwcs-mini-card">
              <svg viewBox="0 0 220 112" aria-label="Шар и сфера">
                <circle cx="110" cy="56" r="44" fill="rgba(38,63,97,0.07)" stroke="#263f61" stroke-width="2.1"/>
                <path d="M66,56 A44,12 0 0,0 154,56" fill="none" stroke="#263f61" stroke-width="1.5"/>
                <path d="M66,56 A44,12 0 0,1 154,56" fill="none" stroke="#94a3b8" stroke-width="1.4" stroke-dasharray="4,3"/>
                <line x1="110" y1="56" x2="144" y2="29" stroke="#b7464e" stroke-width="2.1"/>
                <circle cx="110" cy="56" r="2.8" fill="#1e293b"/>
                <text x="119" y="38" font-size="11" font-weight="700" fill="#b7464e">R</text>
              </svg>
              <strong>Шар и сфера</strong>
              <div><span class="hwcs-math">V = \\tfrac{4}{3}\\pi R^3,\\quad S = 4\\pi R^2</span></div>
            </div>
            <div class="hwcs-mini-card">
              <strong>Полезные соотношения</strong>
              <div>Шар в цилиндре (<span class="hwcs-math">h=2R</span>): <span class="hwcs-math">V_{\\text{шар}}:V_{\\text{цил}} = 2:3</span></div>
              <div>Конус в цилиндре: <span class="hwcs-math">V_{\\text{кон}} = \\tfrac{1}{3}V_{\\text{цил}}</span></div>
              <div>Шар в кубе (<span class="hwcs-math">a</span>): <span class="hwcs-math">R = \\tfrac{a}{2}</span></div>
            </div>
          </div>
        </div>
      `
    },
    {
      id: 'fsu_powers_roots',
      group: 'Алгебра',
      icon: '𝑥²',
      title: 'ФСУ, степени и корни',
      subtitle: '7 формул сокращённого умножения, свойства степеней и корней',
      html: `
        <div class="hwcs-section">
          <h4>1. Формулы сокращённого умножения</h4>
          <ul class="hwcs-formula-list">
            <li><span class="hwcs-math">(a + b)^2 = a^2 + 2ab + b^2</span></li>
            <li><span class="hwcs-math">(a - b)^2 = a^2 - 2ab + b^2</span></li>
            <li><span class="hwcs-math">a^2 - b^2 = (a - b)(a + b)</span></li>
            <li><span class="hwcs-math">(a + b)^3 = a^3 + 3a^2b + 3ab^2 + b^3</span></li>
            <li><span class="hwcs-math">(a - b)^3 = a^3 - 3a^2b + 3ab^2 - b^3</span></li>
            <li><span class="hwcs-math">a^3 + b^3 = (a + b)(a^2 - ab + b^2)</span></li>
            <li><span class="hwcs-math">a^3 - b^3 = (a - b)(a^2 + ab + b^2)</span></li>
          </ul>
        </div>
        <div class="hwcs-section">
          <h4>2. Свойства степеней</h4>
          <ul class="hwcs-formula-list">
            <li><span class="hwcs-math">a^m \\cdot a^n = a^{m+n},\\quad \\dfrac{a^m}{a^n} = a^{m-n},\\quad (a^m)^n = a^{mn}</span></li>
            <li><span class="hwcs-math">(ab)^n = a^n b^n,\\quad \\left(\\dfrac{a}{b}\\right)^n = \\dfrac{a^n}{b^n}</span></li>
            <li><span class="hwcs-math">a^0 = 1\\ (a\\ne 0),\\quad a^{-n} = \\dfrac{1}{a^n},\\quad a^{m/n} = \\sqrt[n]{a^m}</span></li>
          </ul>
        </div>
        <div class="hwcs-section">
          <h4>3. Свойства квадратного корня</h4>
          <ul class="hwcs-formula-list">
            <li><span class="hwcs-math">\\sqrt{a^2} = |a|</span> &nbsp;<span class="hwcs-note">(не забывай модуль!)</span></li>
            <li><span class="hwcs-math">\\sqrt{ab} = \\sqrt{a}\\cdot\\sqrt{b},\\quad \\sqrt{\\dfrac{a}{b}} = \\dfrac{\\sqrt{a}}{\\sqrt{b}}\\quad (a\\ge 0,\\ b&gt;0)</span></li>
            <li><span class="hwcs-math">(\\sqrt{a})^2 = a\\quad (a\\ge 0)</span></li>
          </ul>
        </div>
      `
    },
    {
      id: 'quadratic_progressions',
      group: 'Алгебра',
      icon: '𝑎ₙ',
      title: 'Квадратные уравнения и прогрессии',
      subtitle: 'Дискриминант, теорема Виета, парабола и формулы прогрессий',
      html: `
        <div class="hwcs-section">
          <h4>1. Квадратное уравнение <span class="hwcs-math">ax^2 + bx + c = 0</span></h4>
          <ul class="hwcs-formula-list">
            <li><span class="hwcs-math">D = b^2 - 4ac,\\quad x_{1,2} = \\dfrac{-b \\pm \\sqrt{D}}{2a}</span></li>
            <li><strong>Разложение:</strong> <span class="hwcs-math">ax^2 + bx + c = a(x - x_1)(x - x_2)</span></li>
            <li><strong>Теорема Виета:</strong> <span class="hwcs-math">x_1 + x_2 = -\\dfrac{b}{a},\\quad x_1 x_2 = \\dfrac{c}{a}</span></li>
            <li><strong>Вершина параболы:</strong> <span class="hwcs-math">x_0 = -\\dfrac{b}{2a},\\quad y_0 = f(x_0)</span></li>
          </ul>
        </div>
        <div class="hwcs-section">
          <h4>2. Арифметическая прогрессия</h4>
          <ul class="hwcs-formula-list">
            <li><span class="hwcs-math">a_n = a_1 + d(n - 1)</span></li>
            <li><span class="hwcs-math">S_n = \\dfrac{a_1 + a_n}{2}\\cdot n = \\dfrac{2a_1 + d(n - 1)}{2}\\cdot n</span></li>
            <li><span class="hwcs-math">a_n = \\dfrac{a_{n-1} + a_{n+1}}{2}</span></li>
          </ul>
        </div>
        <div class="hwcs-section">
          <h4>3. Геометрическая прогрессия</h4>
          <ul class="hwcs-formula-list">
            <li><span class="hwcs-math">b_n = b_1 \\cdot q^{n-1}</span></li>
            <li><span class="hwcs-math">S_n = \\dfrac{b_1(q^n - 1)}{q - 1}\\quad (q \\ne 1)</span></li>
            <li><strong>Бесконечно убывающая (|q| &lt; 1):</strong> <span class="hwcs-math">S = \\dfrac{b_1}{1 - q}</span></li>
          </ul>
        </div>
      `
    },
    {
      id: 'log_exp',
      group: 'Алгебра',
      icon: '㏒',
      title: 'Логарифмы и показательные функции',
      subtitle: 'ОДЗ, свойства логарифмов, переход к новому основанию',
      html: `
        <div class="hwcs-section">
          <h4>1. Определение и ОДЗ</h4>
          <ul class="hwcs-formula-list">
            <li><span class="hwcs-math">\\log_a b = c \\iff a^c = b</span></li>
            <li><strong>ОДЗ:</strong> <span class="hwcs-math">a &gt; 0,\\quad a \\ne 1,\\quad b &gt; 0</span></li>
            <li><strong>Основное тождество:</strong> <span class="hwcs-math">a^{\\log_a b} = b</span></li>
            <li><span class="hwcs-math">\\log_a 1 = 0,\\quad \\log_a a = 1,\\quad \\log_a a^k = k</span></li>
          </ul>
        </div>
        <div class="hwcs-section">
          <h4>2. Свойства логарифмов</h4>
          <ul class="hwcs-formula-list">
            <li><span class="hwcs-math">\\log_a(bc) = \\log_a b + \\log_a c</span></li>
            <li><span class="hwcs-math">\\log_a\\left(\\dfrac{b}{c}\\right) = \\log_a b - \\log_a c</span></li>
            <li><span class="hwcs-math">\\log_a(b^k) = k\\log_a b,\\quad \\log_{a^m} b = \\dfrac{1}{m}\\log_a b</span></li>
            <li><strong>Переход к основанию c:</strong> <span class="hwcs-math">\\log_a b = \\dfrac{\\log_c b}{\\log_c a},\\quad \\log_a b = \\dfrac{1}{\\log_b a}</span></li>
          </ul>
          <p class="hwcs-note" style="margin-top:8px;"><strong>Важно для неравенств:</strong> при <span class="hwcs-math">a &gt; 1</span> знак сохраняется, при <span class="hwcs-math">0 &lt; a &lt; 1</span> знак меняется на противоположный!</p>
        </div>
      `
    },
    {
      id: 'derivative_table',
      group: 'Начала анализа',
      icon: '𝑓′',
      title: 'Производная и первообразная',
      subtitle: 'Таблица производных, правила, касательная и экстремумы',
      html: `
        <div class="hwcs-section">
          <h4>1. Таблица производных</h4>
          <div class="hwcs-table-wrap">
            <table class="hwcs-table">
              <thead><tr><th><span class="hwcs-math">f(x)</span></th><th><span class="hwcs-math">f'(x)</span></th><th><span class="hwcs-math">f(x)</span></th><th><span class="hwcs-math">f'(x)</span></th></tr></thead>
              <tbody>
                <tr><td><span class="hwcs-math">C</span></td><td><span class="hwcs-math">0</span></td><td><span class="hwcs-math">\\sin x</span></td><td><span class="hwcs-math">\\cos x</span></td></tr>
                <tr><td><span class="hwcs-math">x^n</span></td><td><span class="hwcs-math">n x^{n-1}</span></td><td><span class="hwcs-math">\\cos x</span></td><td><span class="hwcs-math">-\\sin x</span></td></tr>
                <tr><td><span class="hwcs-math">\\sqrt{x}</span></td><td><span class="hwcs-math">\\tfrac{1}{2\\sqrt{x}}</span></td><td><span class="hwcs-math">e^x</span></td><td><span class="hwcs-math">e^x</span></td></tr>
                <tr><td><span class="hwcs-math">\\tfrac{1}{x}</span></td><td><span class="hwcs-math">-\\tfrac{1}{x^2}</span></td><td><span class="hwcs-math">a^x</span></td><td><span class="hwcs-math">a^x\\ln a</span></td></tr>
                <tr><td><span class="hwcs-math">\\ln x</span></td><td><span class="hwcs-math">\\tfrac{1}{x}</span></td><td><span class="hwcs-math">\\operatorname{tg} x</span></td><td><span class="hwcs-math">\\tfrac{1}{\\cos^2 x}</span></td></tr>
              </tbody>
            </table>
          </div>
        </div>
        <div class="hwcs-section">
          <h4>2. Правила дифференцирования</h4>
          <ul class="hwcs-formula-list">
            <li><span class="hwcs-math">(u \\pm v)' = u' \\pm v',\\quad (Cu)' = Cu'</span></li>
            <li><span class="hwcs-math">(uv)' = u'v + uv'</span></li>
            <li><span class="hwcs-math">\\left(\\dfrac{u}{v}\\right)' = \\dfrac{u'v - uv'}{v^2}</span></li>
            <li><strong>Сложная функция:</strong> <span class="hwcs-math">(f(g(x)))' = f'(g(x))\\cdot g'(x)</span></li>
          </ul>
        </div>
        <div class="hwcs-section">
          <h4>3. Геометрический и физический смысл</h4>
          <ul class="hwcs-formula-list">
            <li><strong>Касательная:</strong> <span class="hwcs-math">k = \\operatorname{tg}\\alpha = f'(x_0),\\quad y = f(x_0) + f'(x_0)(x - x_0)</span></li>
            <li><strong>Физический смысл:</strong> <span class="hwcs-math">v(t) = x'(t),\\quad a(t) = v'(t)</span></li>
            <li><strong>Экстремумы:</strong> смена знака <span class="hwcs-math">f'</span> с <span class="hwcs-math">+\\to -</span> (max), с <span class="hwcs-math">-\\to +</span> (min).</li>
          </ul>
        </div>
      `
    },
    {
      id: 'probability',
      group: 'Вероятность',
      icon: '🎲',
      title: 'Теория вероятностей и статистика',
      subtitle: 'Классическая формула, операции с событиями, среднее и медиана',
      html: `
        <div class="hwcs-section">
          <h4>1. Основные формулы вероятности</h4>
          <ul class="hwcs-formula-list">
            <li><strong>Классическое определение:</strong> <span class="hwcs-math">P(A) = \\dfrac{m}{n}</span> (благоприятные / все)</li>
            <li><strong>Противоположное событие:</strong> <span class="hwcs-math">P(\\bar{A}) = 1 - P(A)</span></li>
            <li><strong>Несовместные (ИЛИ):</strong> <span class="hwcs-math">P(A\\cup B) = P(A) + P(B)</span></li>
            <li><strong>Любые (ИЛИ):</strong> <span class="hwcs-math">P(A\\cup B) = P(A) + P(B) - P(A\\cap B)</span></li>
            <li><strong>Независимые (И):</strong> <span class="hwcs-math">P(A\\cap B) = P(A)\\cdot P(B)</span></li>
            <li><strong>Условная вероятность:</strong> <span class="hwcs-math">P(A\\mid B) = \\dfrac{P(A\\cap B)}{P(B)}</span></li>
          </ul>
        </div>
        <div class="hwcs-section">
          <h4>2. Статистика</h4>
          <ul class="hwcs-formula-list">
            <li><strong>Среднее арифметическое:</strong> <span class="hwcs-math">\\bar{x} = \\dfrac{x_1 + x_2 + \\dots + x_n}{n}</span></li>
            <li><strong>Размах:</strong> <span class="hwcs-math">x_{\\max} - x_{\\min}</span></li>
            <li><strong>Медиана:</strong> середина упорядоченного ряда (для чётного числа — среднее двух центральных).</li>
          </ul>
        </div>
      `
    },
    {
      id: 'physics_mechanics',
      group: 'Физика',
      icon: '⚙️',
      title: 'Физика: механика и энергия',
      subtitle: 'Кинематика, законы Ньютона, импульс, работа и энергия',
      html: `
        <div class="hwcs-section">
          <h4>1. Кинематика</h4>
          <ul class="hwcs-formula-list">
            <li><span class="hwcs-math">v = v_0 + at,\\quad s = v_0 t + \\dfrac{at^2}{2},\\quad s = \\dfrac{v^2 - v_0^2}{2a}</span></li>
            <li><strong>Окружность:</strong> <span class="hwcs-math">a_\\text{ц} = \\dfrac{v^2}{R} = \\omega^2 R,\\quad v = \\dfrac{2\\pi R}{T} = \\omega R</span></li>
          </ul>
        </div>
        <div class="hwcs-section">
          <h4>2. Динамика и силы</h4>
          <ul class="hwcs-formula-list">
            <li><strong>II закон Ньютона:</strong> <span class="hwcs-math">\\vec{F}_{\\text{рез}} = m\\vec{a}</span></li>
            <li><strong>Трение / упругость / тяготение:</strong> <span class="hwcs-math">F_{\\text{тр}} = \\mu N,\\quad F_{\\text{упр}} = k\\Delta x,\\quad F = G\\dfrac{m_1 m_2}{R^2}</span></li>
            <li><strong>Давление жидкости / Архимед:</strong> <span class="hwcs-math">p = \\rho gh,\\quad F_A = \\rho_{\\text{ж}} g V_{\\text{погр}}</span></li>
          </ul>
        </div>
        <div class="hwcs-section">
          <h4>3. Импульс и энергия</h4>
          <ul class="hwcs-formula-list">
            <li><span class="hwcs-math">\\vec{p} = m\\vec{v},\\quad \\Delta\\vec{p} = \\vec{F}\\Delta t</span></li>
            <li><span class="hwcs-math">E_{\\text{к}} = \\dfrac{mv^2}{2},\\quad E_{\\text{п}} = mgh,\\quad E_{\\text{упр}} = \\dfrac{k(\\Delta x)^2}{2}</span></li>
            <li><span class="hwcs-math">A = Fs\\cos\\alpha,\\quad N = \\dfrac{A}{t} = Fv</span></li>
          </ul>
        </div>
      `
    },
    {
      id: 'physics_electro_thermo',
      group: 'Физика',
      icon: '⚡',
      title: 'Физика: электричество, теплота и оптика',
      subtitle: 'Закон Ома, мощность, теплота Q=cmΔt и формула тонкой линзы',
      html: `
        <div class="hwcs-section">
          <h4>1. Электричество</h4>
          <ul class="hwcs-formula-list">
            <li><strong>Закон Ома:</strong> <span class="hwcs-math">I = \\dfrac{U}{R},\\quad R = \\rho\\dfrac{l}{S}</span></li>
            <li><strong>Последовательно:</strong> <span class="hwcs-math">I = \\text{const},\\quad U = U_1 + U_2,\\quad R = R_1 + R_2</span></li>
            <li><strong>Параллельно:</strong> <span class="hwcs-math">U = \\text{const},\\quad I = I_1 + I_2,\\quad \\dfrac{1}{R} = \\dfrac{1}{R_1} + \\dfrac{1}{R_2}</span></li>
            <li><strong>Мощность и Джоуль–Ленц:</strong> <span class="hwcs-math">P = UI = I^2 R = \\dfrac{U^2}{R},\\quad Q = I^2 Rt</span></li>
          </ul>
        </div>
        <div class="hwcs-section">
          <h4>2. Тепловые явления</h4>
          <ul class="hwcs-formula-list">
            <li><strong>Нагрев / охлаждение:</strong> <span class="hwcs-math">Q = cm\\Delta t</span></li>
            <li><strong>Плавление / парообразование / сгорание:</strong> <span class="hwcs-math">Q = \\lambda m,\\quad Q = Lm,\\quad Q = qm</span></li>
            <li><strong>КПД:</strong> <span class="hwcs-math">\\eta = \\dfrac{A_{\\text{пол}}}{Q_{\\text{затр}}}\\cdot 100\\%</span></li>
          </ul>
        </div>
        <div class="hwcs-section">
          <h4>3. Оптика</h4>
          <ul class="hwcs-formula-list">
            <li><strong>Тонкая линза:</strong> <span class="hwcs-math">D = \\dfrac{1}{F} = \\dfrac{1}{d} + \\dfrac{1}{f},\\quad \\Gamma = \\dfrac{f}{d} = \\dfrac{H}{h}</span></li>
            <li><strong>Преломление (Снеллиус):</strong> <span class="hwcs-math">n_1\\sin\\alpha = n_2\\sin\\beta</span></li>
          </ul>
        </div>
      `
    }
  ];

  const BY_ID = Object.create(null);
  LIBRARY.forEach((item) => { BY_ID[item.id] = item; });

  function getById(id) {
    return BY_ID[String(id || '').trim()] || null;
  }

  function normalizeList(raw) {
    let arr = raw;
    if (typeof raw === 'string') {
      const s = raw.trim();
      if (!s) return [];
      try { arr = JSON.parse(s); } catch (_) {
        return /^[a-z0-9_-]{1,64}$/.test(s) ? [s] : [];
      }
    }
    if (!Array.isArray(arr)) return [];
    const out = [];
    const seen = new Set();
    for (const item of arr) {
      if (out.length >= 8) break;
      if (typeof item === 'string') {
        const cid = item.trim();
        if (cid && !seen.has(cid) && getById(cid)) {
          seen.add(cid);
          out.push(cid);
        }
      } else if (item && typeof item === 'object') {
        const ctype = String(item.type || '').toLowerCase();
        const cid = String(item.id || '').trim();
        if (ctype === 'custom' || (item.title !== undefined && item.content !== undefined && ctype !== 'builtin')) {
          const title = String(item.title || '').trim().slice(0, 80) || 'Шпаргалка от учителя';
          const content = String(item.content || '').trim().slice(0, 4000);
          if (!content && !item.title) continue;
          const finalId = cid || ('custom_' + (out.length + 1) + '_' + Date.now());
          if (!seen.has(finalId)) {
            seen.add(finalId);
            out.push({ type: 'custom', id: finalId, title, content });
          }
        } else if (cid && !seen.has(cid) && getById(cid)) {
          seen.add(cid);
          out.push(cid);
        }
      }
    }
    return out;
  }

  function getItemMeta(item) {
    if (typeof item === 'string') {
      const built = getById(item);
      if (built) {
        return {
          id: built.id,
          type: 'builtin',
          icon: built.icon,
          title: built.title,
          subtitle: built.subtitle,
          group: built.group
        };
      }
      return { id: item, type: 'builtin', icon: '📎', title: item, subtitle: '', group: '' };
    }
    if (item && typeof item === 'object') {
      if (item.type === 'custom' || (item.content !== undefined && item.title !== undefined)) {
        return {
          id: String(item.id || 'custom'),
          type: 'custom',
          icon: '📝',
          title: String(item.title || 'Шпаргалка от учителя'),
          subtitle: 'Персональная шпаргалка преподавателя',
          group: 'От учителя'
        };
      }
      return getItemMeta(String(item.id || ''));
    }
    return null;
  }

  function renderMathInContainer(container) {
    if (!container) return;
    if (root.katex && typeof root.katex.render === 'function') {
      container.querySelectorAll('.hwcs-math').forEach((el) => {
        if (el.dataset.hwcsRendered === '1') return;
        const tex = el.textContent.trim();
        try {
          root.katex.render(tex, el, { throwOnError: false, displayMode: el.dataset.display === '1' });
          el.dataset.hwcsRendered = '1';
        } catch (_) {}
      });
    }
  }

  function renderCustomTextToHtml(rawText) {
    const escaped = esc(rawText || '');
    if (!root.katex || typeof root.katex.renderToString !== 'function') {
      return escaped;
    }
    // Сначала блочные формулы $$...$$, затем строчные $...$
    let out = escaped.replace(/\$\$([\s\S]+?)\$\$/g, (_, tex) => {
      const decoded = tex.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&').replace(/&#39;/g, "'").replace(/&quot;/g, '"');
      try {
        return '<div style="margin:6px 0;overflow-x:auto;">' + root.katex.renderToString(decoded.trim(), { throwOnError: false, displayMode: true }) + '</div>';
      } catch (_) {
        return '$$' + tex + '$$';
      }
    });
    out = out.replace(/\$([^$\n]+?)\$/g, (_, tex) => {
      const decoded = tex.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&').replace(/&#39;/g, "'").replace(/&quot;/g, '"');
      try {
        return root.katex.renderToString(decoded.trim(), { throwOnError: false, displayMode: false });
      } catch (_) {
        return '$' + tex + '$';
      }
    });
    return out;
  }

  function renderItemInto(container, item) {
    if (!container || !item) return;
    const meta = getItemMeta(item);
    if (!meta) return;

    if (meta.type === 'custom') {
      container.innerHTML = `
        <div class="hwcs-section">
          <h4>📝 ${esc(meta.title)}</h4>
          <div class="hwcs-custom-body">${renderCustomTextToHtml(item.content || '')}</div>
        </div>
      `;
      return;
    }

    const built = getById(meta.id);
    if (!built) {
      container.innerHTML = `<div class="hwcs-section"><p class="hwcs-note">Шпаргалка не найдена.</p></div>`;
      return;
    }

    container.innerHTML = built.html;
    if (built.mountWidget === 'trig_circle') {
      const slot = container.querySelector('[data-hwcs-widget="trig_circle"]');
      if (slot && typeof root.mountTrigCircleWidget === 'function') {
        root.mountTrigCircleWidget(slot, { maxWidth: 420, initialDeg: 30, showTg: true, showCtg: true });
      } else if (slot) {
        slot.innerHTML = '<p class="hwcs-note">Интерактивная окружность загружается… Обновите страницу, если виджет не появился.</p>';
      }
    }
    if (typeof built.onMount === 'function') {
      built.onMount(container);
    }
    renderMathInContainer(container);
  }

  // --- Выдвижная панель (drawer) / предпросмотр (modal) ---
  let backdropEl = null;
  let drawerItems = [];
  let activeItemId = null;

  function ensureDrawerDom() {
    if (backdropEl) return backdropEl;
    backdropEl = document.createElement('div');
    backdropEl.className = 'hwcs-drawer-backdrop';
    backdropEl.id = 'hwcs-drawer-backdrop';
    backdropEl.setAttribute('role', 'dialog');
    backdropEl.setAttribute('aria-modal', 'true');
    backdropEl.setAttribute('aria-labelledby', 'hwcs-drawer-title');
    backdropEl.innerHTML = `
      <div class="hwcs-drawer">
        <div class="hwcs-drawer-header">
          <div class="hwcs-drawer-title-wrap">
            <span class="hwcs-drawer-icon" id="hwcs-drawer-icon">📎</span>
            <div style="min-width:0;">
              <h3 class="hwcs-drawer-title" id="hwcs-drawer-title">Шпаргалка</h3>
              <div class="hwcs-drawer-sub" id="hwcs-drawer-sub"></div>
            </div>
          </div>
          <button type="button" class="hwcs-close-btn" id="hwcs-close-x" aria-label="Закрыть шпаргалку" title="Закрыть (Esc)">×</button>
        </div>
        <div class="hwcs-tabs" id="hwcs-tabs" style="display:none;"></div>
        <div class="hwcs-drawer-body" id="hwcs-drawer-body"></div>
        <div class="hwcs-drawer-footer">
          <span>Подсказка: закрыть можно кнопкой «×» или клавишей Esc</span>
          <button type="button" class="hwcs-tab" id="hwcs-close-btn">Закрыть</button>
        </div>
      </div>
    `;
    document.body.appendChild(backdropEl);

    // Не закрываем по клику на фон — закрытие только по «×», «Закрыть» или Esc.
    backdropEl.querySelector('#hwcs-close-x').addEventListener('click', closeDrawer);
    backdropEl.querySelector('#hwcs-close-btn').addEventListener('click', closeDrawer);
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && backdropEl && backdropEl.classList.contains('is-open')) {
        closeDrawer();
      }
    });
    return backdropEl;
  }

  function renderDrawerState() {
    const bd = ensureDrawerDom();
    const tabsEl = bd.querySelector('#hwcs-tabs');
    const bodyEl = bd.querySelector('#hwcs-drawer-body');
    const iconEl = bd.querySelector('#hwcs-drawer-icon');
    const titleEl = bd.querySelector('#hwcs-drawer-title');
    const subEl = bd.querySelector('#hwcs-drawer-sub');

    const current = drawerItems.find((it) => getItemMeta(it).id === activeItemId) || drawerItems[0];
    if (!current) return;
    const meta = getItemMeta(current);
    activeItemId = meta.id;

    iconEl.textContent = meta.icon;
    titleEl.textContent = meta.title;
    subEl.textContent = meta.subtitle || '';

    if (drawerItems.length > 1) {
      tabsEl.style.display = 'flex';
      tabsEl.innerHTML = drawerItems.map((it) => {
        const m = getItemMeta(it);
        const cls = m.id === activeItemId ? 'hwcs-tab is-active' : 'hwcs-tab';
        return `<button type="button" class="${cls}" data-hwcs-tab="${esc(m.id)}">${esc(m.icon)} ${esc(m.title)}</button>`;
      }).join('');
      tabsEl.querySelectorAll('[data-hwcs-tab]').forEach((btn) => {
        btn.addEventListener('click', () => {
          activeItemId = btn.getAttribute('data-hwcs-tab');
          renderDrawerState();
        });
      });
    } else {
      tabsEl.style.display = 'none';
      tabsEl.innerHTML = '';
    }

    bodyEl.scrollTop = 0;
    renderItemInto(bodyEl, current);
  }

  function openDrawer(items, initialId, options) {
    const normalized = normalizeList(items);
    if (normalized.length === 0) return;
    drawerItems = normalized;
    activeItemId = initialId || getItemMeta(normalized[0]).id;
    const bd = ensureDrawerDom();
    const isCenter = options && options.mode === 'modal';
    bd.classList.toggle('is-modal-center', Boolean(isCenter));
    renderDrawerState();
    bd.classList.add('is-open');
  }

  function closeDrawer() {
    if (!backdropEl) return;
    backdropEl.classList.remove('is-open');
  }

  root.HwCheatsheets = {
    LIBRARY,
    getById,
    normalizeList,
    getItemMeta,
    renderItemInto,
    renderMathInContainer,
    openDrawer,
    closeDrawer
  };
})(window);
