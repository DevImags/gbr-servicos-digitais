/* ==========================================================================
   app.js
   Modal de orçamento + menu mobile + autenticação Google (Firebase) + header.
   Todo acesso ao Firebase passa por contact-service.js / firebase-config.js.
   ========================================================================== */

// ---------- Elementos do menu mobile ----------
const btnMenuMobile = document.getElementById("btn-menu-mobile");
const menuMobile = document.getElementById("menu-mobile");
const iconeMenuMobile = document.getElementById("icone-menu-mobile");

// ---------- Elementos do modal ----------
const modal = document.getElementById("modal-contato");
const btnFecharModal = document.getElementById("btn-fechar-modal");
const overlayModal = document.getElementById("modal-overlay");
const botoesAbrirModal = document.querySelectorAll("[data-open-modal]");

const etapaAuth = document.getElementById("etapa-auth");
const etapaForm = document.getElementById("form-orcamento");
const etapaSucesso = document.getElementById("etapa-sucesso");

const btnLoginGoogle = document.getElementById("btn-login-google");
const btnTrocarConta = document.getElementById("btn-trocar-conta");
const btnNovoEnvio = document.getElementById("btn-novo-envio");

const usuarioLogadoNome = document.getElementById("usuario-logado-nome");
const usuarioLogadoEmail = document.getElementById("usuario-logado-email");

// ---------- Elementos do formulário ----------
const formOrcamento = document.getElementById("form-orcamento");
const inputEmpresa = document.getElementById("campo-empresa");
const selectServico = document.getElementById("campo-servico");
const selectCanal = document.getElementById("campo-canal");
const inputContato = document.getElementById("campo-contato");
const textareaMensagem = document.getElementById("campo-mensagem");
const feedbackErro = document.getElementById("feedback-erro");
const btnSubmit = document.getElementById("btn-submit-orcamento");

// ---------- Estado ----------
let usuarioAtual = null;
let servicoFirebase = null;
let ultimoElementoFocado = null;

// ---------- Menu Mobile ----------
function alternarMenuMobile(forcarFechar = false) {
  if (!menuMobile || !btnMenuMobile) return;
  const estaAberto = !menuMobile.classList.contains("hidden");
  const abrir = forcarFechar ? false : !estaAberto;

  menuMobile.classList.toggle("hidden", !abrir);
  btnMenuMobile.setAttribute("aria-expanded", String(abrir));
  btnMenuMobile.setAttribute("aria-label", abrir ? "Fechar menu de navegação" : "Abrir menu de navegação");
  if (iconeMenuMobile) {
    iconeMenuMobile.textContent = abrir ? "✕" : "☰";
  }
}

btnMenuMobile?.addEventListener("click", () => alternarMenuMobile());

menuMobile?.querySelectorAll("a").forEach((link) => {
  link.addEventListener("click", () => alternarMenuMobile(true));
});

// ---------- Helpers de UI ----------
function exibirErro(mensagem) {
  if (!feedbackErro) return;
  feedbackErro.textContent = mensagem;
  feedbackErro.classList.remove("hidden");
}

function limparErro() {
  if (!feedbackErro) return;
  feedbackErro.textContent = "";
  feedbackErro.classList.add("hidden");
}

function obterElementosFocaveisModal() {
  if (!modal) return [];
  return Array.from(
    modal.querySelectorAll(
      'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
    )
  ).filter((el) => el.offsetParent !== null);
}

function atualizarVisualModal() {
  limparErro();
  etapaSucesso?.classList.add("hidden");

  if (usuarioAtual) {
    etapaAuth?.classList.add("hidden");
    etapaForm?.classList.remove("hidden");

    if (usuarioLogadoNome) {
      usuarioLogadoNome.textContent = usuarioAtual.displayName || "Conta verificada";
    }
    if (usuarioLogadoEmail) {
      usuarioLogadoEmail.textContent = usuarioAtual.email || "";
    }
  } else {
    etapaForm?.classList.add("hidden");
    etapaAuth?.classList.remove("hidden");
  }
}

function abrirModal(servicoPreSelecionado = "") {
  if (!modal) {
    console.warn("Elemento #modal-contato não encontrado no DOM.");
    return;
  }
  ultimoElementoFocado = document.activeElement;
  alternarMenuMobile(true);

  if (servicoPreSelecionado && selectServico) {
    selectServico.value = servicoPreSelecionado;
  }
  atualizarVisualModal();
  modal.classList.remove("hidden");
  modal.classList.add("flex");
  document.body.classList.add("overflow-hidden");

  // Move o foco para dentro do modal
  const focaveis = obterElementosFocaveisModal();
  if (focaveis.length > 0) {
    focaveis[0].focus();
  }
}

function fecharModal() {
  if (!modal) return;
  modal.classList.add("hidden");
  modal.classList.remove("flex");
  document.body.classList.remove("overflow-hidden");

  if (ultimoElementoFocado && typeof ultimoElementoFocado.focus === "function") {
    ultimoElementoFocado.focus();
  }
}

// ---------- Abrir / fechar modal e Focus Trap ----------
botoesAbrirModal.forEach((btn) => {
  btn.addEventListener("click", (e) => {
    e.preventDefault();
    const servico = btn.getAttribute("data-servico") || "";
    abrirModal(servico);
  });
});

btnFecharModal?.addEventListener("click", fecharModal);

overlayModal?.addEventListener("click", (e) => {
  if (e.target === overlayModal) {
    fecharModal();
  }
});

document.addEventListener("keydown", (e) => {
  if (!modal || modal.classList.contains("hidden")) return;

  if (e.key === "Escape") {
    fecharModal();
    return;
  }

  if (e.key === "Tab") {
    const focaveis = obterElementosFocaveisModal();
    if (focaveis.length === 0) return;

    const primeiro = focaveis[0];
    const ultimo = focaveis[focaveis.length - 1];

    if (e.shiftKey && document.activeElement === primeiro) {
      e.preventDefault();
      ultimo.focus();
    } else if (!e.shiftKey && document.activeElement === ultimo) {
      e.preventDefault();
      primeiro.focus();
    }
  }
});

// ---------- Carregamento do Firebase (dinâmico) ----------
(async () => {
  try {
    const firebaseMod = await import("./firebase-config.js");
    const contactMod = await import("./contact-service.js");
    servicoFirebase = { ...firebaseMod, ...contactMod };

    servicoFirebase.observarUsuario((user) => {
      usuarioAtual = user;
      if (modal && !modal.classList.contains("hidden")) {
        atualizarVisualModal();
      }
    });
  } catch (err) {
    console.warn("Firebase ainda não configurado ou com erro na inicialização:", err);
  }
})();

// ---------- Login com Google ----------
btnLoginGoogle?.addEventListener("click", async () => {
  limparErro();

  if (!servicoFirebase?.autenticarClienteGoogle) {
    exibirErro("Verifique a configuração do Firebase em firebase-config.js e do App Check.");
    return;
  }

  btnLoginGoogle.disabled = true;
  btnLoginGoogle.textContent = "Verificando conta...";

  try {
    usuarioAtual = await servicoFirebase.autenticarClienteGoogle();
    atualizarVisualModal();
  } catch (err) {
    etapaForm?.classList.add("hidden");
    etapaSucesso?.classList.add("hidden");
    etapaAuth?.classList.remove("hidden");

    if (err?.code === "auth/popup-closed-by-user" || err?.code === "auth/cancelled-popup-request") {
      exibirErro("A janela de login foi fechada antes de concluir. Clique em 'Continuar com Google' novamente.");
    } else if (err?.code === "auth/popup-blocked") {
      exibirErro("O navegador bloqueou a janela pop-up. Permita pop-ups para este site e tente novamente.");
    } else if (err?.code === "auth/unauthorized-domain") {
      exibirErro("Este domínio não está autorizado no Firebase. Adicione-o em Authentication > Configurações > Domínios autorizados.");
    } else if (typeof err?.code === "string" && err.code.startsWith("appCheck/")) {
      exibirErro("Falha na verificação de segurança (App Check). Recarregue a página e tente novamente.");
    } else {
      exibirErro("Não foi possível concluir a verificação com o Google. Tente novamente em instantes.");
    }
    console.error(err);
  } finally {
    btnLoginGoogle.disabled = false;
    btnLoginGoogle.textContent = "Continuar com Google";
  }
});

// ---------- Trocar conta ----------
btnTrocarConta?.addEventListener("click", async () => {
  try {
    await servicoFirebase?.sairDaConta?.();
  } catch (err) {
    exibirErro("Não foi possível sair da conta. Tente novamente.");
    console.error(err);
  }
});

// ---------- Envio do formulário ----------
formOrcamento?.addEventListener("submit", async (e) => {
  e.preventDefault();
  limparErro();

  if (!servicoFirebase?.enviarSolicitacaoContato) {
    exibirErro("Serviço de envio indisponível. Recarregue a página e tente novamente.");
    return;
  }

  const dados = {
    empresa: inputEmpresa?.value || "",
    servico: selectServico?.value || "",
    canalPreferido: selectCanal?.value || "WhatsApp",
    contatoCliente: inputContato?.value || "",
    mensagem: textareaMensagem?.value || ""
  };

  const textoOriginal = btnSubmit?.innerHTML || "Enviar solicitação";
  if (btnSubmit) {
    btnSubmit.disabled = true;
    btnSubmit.textContent = "Enviando com segurança...";
  }

  try {
    await servicoFirebase.enviarSolicitacaoContato(dados);
    formOrcamento.reset();
    etapaAuth?.classList.add("hidden");
    etapaForm?.classList.add("hidden");
    etapaSucesso?.classList.remove("hidden");
  } catch (err) {
    exibirErro(err?.message || "Não foi possível enviar sua solicitação agora.");
    console.error(err);
  } finally {
    if (btnSubmit) {
      btnSubmit.disabled = false;
      btnSubmit.innerHTML = textoOriginal;
    }
  }
});

btnNovoEnvio?.addEventListener("click", () => {
  atualizarVisualModal();
});

// ---------- Borda do header ao rolar ----------
const header = document.querySelector("header");

function atualizarBordaHeader() {
  if (!header) return;

  if (window.scrollY > 12) {
    header.classList.remove("border-transparent");
    header.classList.add("border-limebrand-300", "shadow-xs");
  } else {
    header.classList.add("border-transparent");
    header.classList.remove("border-limebrand-300", "shadow-xs");
  }
}

window.addEventListener("scroll", atualizarBordaHeader, { passive: true });
atualizarBordaHeader();