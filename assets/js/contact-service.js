import { auth, googleProvider, db } from "./firebase-config.js";
import { signInWithPopup, onAuthStateChanged, signOut } from "https://www.gstatic.com/firebasejs/11.0.2/firebase-auth.js";
import { collection, addDoc, serverTimestamp } from "https://www.gstatic.com/firebasejs/11.0.2/firebase-firestore.js";

const SERVICOS_PERMITIDOS = new Set([
  "Perfil da Empresa no Google",
  "Criação de site profissional",
  "Manutenção e suporte contínuo",
  "Combo: Google + Site"
]);

const CANAIS_PERMITIDOS = new Set([
  "WhatsApp",
  "E-mail",
  "Ligação"
]);

// Autentica o cliente com um clique via Google
export async function autenticarClienteGoogle() {
  const resultado = await signInWithPopup(auth, googleProvider);
  return resultado.user;
}

// Encerra a sessão (usado no botão "Trocar conta")
export async function sairDaConta() {
  await signOut(auth);
}

// Monitora se o cliente já está logado
export function observarUsuario(callback) {
  return onAuthStateChanged(auth, (user) => {
    callback(user);
  });
}

// Grava o pedido de orçamento no Firestore de forma protegida
export async function enviarSolicitacaoContato({ empresa, servico, canalPreferido, contatoCliente, mensagem }) {
  const user = auth.currentUser;

  if (!user) {
    throw new Error("É necessário validar sua conta antes de enviar a solicitação.");
  }

  const empresaLimpa = (empresa || "").trim();
  const servicoLimpo = (servico || "").trim();
  const canalLimpo = (canalPreferido || "WhatsApp").trim();
  const contatoLimpo = (contatoCliente || "").trim();
  const mensagemLimpa = (mensagem || "").trim();

  if (empresaLimpa.length < 2 || empresaLimpa.length > 120) {
    throw new Error("Informe o nome da empresa ou negócio (entre 2 e 120 caracteres).");
  }

  if (!SERVICOS_PERMITIDOS.has(servicoLimpo)) {
    throw new Error("Selecione um serviço válido.");
  }

  if (!CANAIS_PERMITIDOS.has(canalLimpo)) {
    throw new Error("Selecione um canal de retorno válido.");
  }

  if ((canalLimpo === "WhatsApp" || canalLimpo === "Ligação") && contatoLimpo.length < 8) {
    throw new Error("Informe seu WhatsApp ou telefone para receber retorno por " + canalLimpo + ".");
  }

  if (contatoLimpo.length > 60) {
    throw new Error("O campo de WhatsApp ou telefone ultrapassou o limite permitido.");
  }

  if (mensagemLimpa.length < 10 || mensagemLimpa.length > 2000) {
    throw new Error("Descreva brevemente o que precisa (entre 10 e 2000 caracteres).");
  }

  const docRef = await addDoc(collection(db, "solicitacoes_contato"), {
    uid: user.uid,
    nomeConta: (user.displayName || "Cliente").trim().slice(0, 120),
    emailConta: (user.email || "").trim().slice(0, 180),
    empresa: empresaLimpa,
    servico: servicoLimpo,
    canalPreferido: canalLimpo,
    contatoCliente: contatoLimpo,
    mensagem: mensagemLimpa,
    status: "novo",
    criadoEm: serverTimestamp()
  });

  return docRef.id;
}