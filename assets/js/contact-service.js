import { auth, googleProvider, db } from "./firebase-config.js";
import { signInWithPopup, onAuthStateChanged, signOut } from "https://www.gstatic.com/firebasejs/11.0.2/firebase-auth.js";
import { collection, addDoc, serverTimestamp } from "https://www.gstatic.com/firebasejs/11.0.2/firebase-firestore.js";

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

  // Validação básica antes do envio (as regras do Firestore devem repetir isso)
  const empresaLimpa = (empresa || "").trim();
  const mensagemLimpa = (mensagem || "").trim();

  if (!empresaLimpa || mensagemLimpa.length < 10) {
    throw new Error("Preencha o nome do negócio e descreva brevemente o que precisa.");
  }
  if (empresaLimpa.length > 120 || mensagemLimpa.length > 2000) {
    throw new Error("Algum campo ultrapassou o tamanho máximo permitido.");
  }

  const docRef = await addDoc(collection(db, "solicitacoes_contato"), {
    uid: user.uid,
    nomeConta: user.displayName || "Cliente",
    emailConta: user.email,
    empresa: empresaLimpa,
    servico: servico,
    canalPreferido: canalPreferido,
    contatoCliente: (contatoCliente || "").trim(),
    mensagem: mensagemLimpa,
    status: "novo",
    criadoEm: serverTimestamp()
  });

  return docRef.id;
}
