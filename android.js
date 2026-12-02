/* Grafia · extras de celular Android (só interface; não lê nem grava notas).
 *
 *  - Botão "Instalar" (o Chrome avisa quando o app pode ser instalado).
 *  - Tamanho da letra da nota (A− / A+), lembrado no aparelho.
 *  - Marca <html class="standalone"> quando aberto como app instalado.
 */
(function () {
  'use strict';

  /* ---------- app instalado? ---------- */
  var standalone = false;
  try {
    standalone = (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) || navigator.standalone === true;
  } catch (_) { /* ok */ }
  if (standalone) document.documentElement.classList.add('standalone');

  /* ---------- botão Instalar ---------- */
  var promptInstalar = null;
  var botaoInstalar = null;

  function criarBotao() {
    if (botaoInstalar || standalone) return;
    var acoes = document.querySelector('.topbar-actions');
    if (!acoes) return;
    botaoInstalar = document.createElement('button');
    botaoInstalar.type = 'button';
    botaoInstalar.className = 'btn-instalar';
    botaoInstalar.hidden = true;
    botaoInstalar.textContent = '⬇ Instalar';
    botaoInstalar.title = 'Instalar o Grafia na tela inicial';
    botaoInstalar.addEventListener('click', function () {
      if (!promptInstalar) return;
      var p = promptInstalar;
      promptInstalar = null;
      botaoInstalar.hidden = true;
      try {
        p.prompt();
        if (p.userChoice && p.userChoice.catch) p.userChoice.catch(function () {});
      } catch (_) { /* ok */ }
    });
    acoes.insertBefore(botaoInstalar, acoes.firstChild);
  }

  window.addEventListener('beforeinstallprompt', function (e) {
    e.preventDefault();            // guarda o aviso para mostrar quando a pessoa tocar no botão
    promptInstalar = e;
    criarBotao();
    if (botaoInstalar) botaoInstalar.hidden = false;
  });
  window.addEventListener('appinstalled', function () {
    promptInstalar = null;
    if (botaoInstalar) botaoInstalar.hidden = true;
  });

  /* ---------- tamanho da letra ---------- */
  var TAMANHOS = [0.95, 1.05, 1.1, 1.25, 1.4, 1.6]; // rem; 1.1 é o padrão
  var CHAVE = 'grafia:fonte';
  var idx = 2;
  try {
    var salvo = parseInt(localStorage.getItem(CHAVE), 10);
    if (salvo >= 0 && salvo < TAMANHOS.length) idx = salvo;
  } catch (_) { /* ok */ }

  function aplicarFonte(nova) {
    idx = Math.max(0, Math.min(TAMANHOS.length - 1, nova));
    document.documentElement.style.setProperty('--fonte-nota', TAMANHOS[idx] + 'rem');
    try { localStorage.setItem(CHAVE, String(idx)); } catch (_) { /* ok */ }
    // O sublinhado do Corretor copia o estilo da caixa: manda ele se realinhar.
    window.dispatchEvent(new Event('resize'));
    if (menos) menos.disabled = idx === 0;
    if (mais) mais.disabled = idx === TAMANHOS.length - 1;
  }

  var menos = null, mais = null;
  function criarControleFonte() {
    var rotulo = document.querySelector('.content-label-row > span:first-child');
    if (!rotulo || rotulo.querySelector('.fonte-ctl')) return;
    var caixa = document.createElement('span');
    caixa.className = 'fonte-ctl';
    caixa.setAttribute('role', 'group');
    caixa.setAttribute('aria-label', 'Tamanho da letra');
    menos = document.createElement('button');
    menos.type = 'button'; menos.textContent = 'A−'; menos.setAttribute('aria-label', 'Diminuir a letra');
    mais = document.createElement('button');
    mais.type = 'button'; mais.textContent = 'A+'; mais.setAttribute('aria-label', 'Aumentar a letra');
    menos.addEventListener('click', function () { aplicarFonte(idx - 1); });
    mais.addEventListener('click', function () { aplicarFonte(idx + 1); });
    caixa.appendChild(menos);
    caixa.appendChild(mais);
    rotulo.appendChild(caixa);
  }

  function iniciar() {
    criarBotao();
    criarControleFonte();
    aplicarFonte(idx);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', iniciar);
  else iniciar();
})();
