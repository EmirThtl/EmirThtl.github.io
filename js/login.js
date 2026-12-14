"use strict";

/**
 * VisionVerify AI — Login & Register Controller (login.html)
 */

(function initLoginPage(VV) {
  let mode = "login";
  const dom = {};

  function cacheDom() {
    const ids = {
      heading: "login-heading",
      subtitle: "login-subtitle",
      form: "auth-form",
      nameField: "register-name-field",
      fullname: "auth-fullname",
      email: "auth-email",
      password: "auth-password",
      togglePwd: "btn-toggle-password",
      extraRow: "auth-extra-row",
      forgotBtn: "btn-forgot-password",
      submitBtn: "btn-auth-submit",
      switchText: "auth-switch-text",
      switchBtn: "btn-auth-switch",
      topRegisterBtn: "btn-top-register",
    };
    Object.entries(ids).forEach(([k, id]) => {
      dom[k] = document.getElementById(id);
    });
  }

  function updateModeUi() {
    const isRegister = mode === "register";
    dom.heading.textContent = isRegister ? "Kayıt Ol" : "Giriş Yap";
    dom.subtitle.textContent = isRegister
      ? "Yeni Öğrenci Hesabı Oluşturun"
      : "Öğrenci ve Adli Bilişim Platformu";
    dom.nameField.classList.toggle("hidden", !isRegister);
    dom.extraRow.classList.toggle("hidden", isRegister);
    dom.submitBtn.textContent = isRegister ? "Hesap Oluştur" : "Giriş Yap";
    dom.switchText.textContent = isRegister ? "Zaten hesabınız var mı?" : "Hesabınız yok mu?";
    dom.switchBtn.textContent = isRegister ? "Giriş Yapın" : "Kayıt Olun";
    dom.topRegisterBtn.textContent = isRegister ? "Giriş Yap" : "Kayıt Ol";
  }

  function handleSubmit(event) {
    event.preventDefault();
    const email = dom.email.value.trim();
    const password = dom.password.value.trim();

    if (!email || !email.includes("@")) {
      VV.showToast("Lütfen geçerli bir e-posta adresi girin.", "error");
      return;
    }
    if (password.length < 6) {
      VV.showToast("Şifre en az 6 karakter olmalıdır.", "error");
      return;
    }

    const current = VV.store.getUser();
    const updatedName = mode === "register" && dom.fullname.value.trim()
      ? dom.fullname.value.trim()
      : current.fullName;
    VV.store.saveUser({ ...current, fullName: updatedName, email });
    window.location.href = "index.html";
  }

  document.addEventListener("DOMContentLoaded", () => {
    VV.initSharedChrome();
    cacheDom();

    const user = VV.store.getUser();
    dom.email.value = user.email;

    dom.form.addEventListener("submit", handleSubmit);
    dom.switchBtn.addEventListener("click", () => {
      mode = mode === "login" ? "register" : "login";
      updateModeUi();
    });
    dom.topRegisterBtn.addEventListener("click", () => {
      mode = mode === "login" ? "register" : "login";
      updateModeUi();
    });
    dom.forgotBtn.addEventListener("click", () => {
      VV.showToast("Şifre sıfırlama bağlantısı öğrenci e-posta adresinize gönderildi (Demo).", "info");
    });
    dom.togglePwd.addEventListener("click", () => {
      const hidden = dom.password.type === "password";
      dom.password.type = hidden ? "text" : "password";
      dom.togglePwd.querySelector("span").textContent = hidden ? "visibility_off" : "visibility";
    });

    document.querySelectorAll("[data-info-action]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const text = btn.dataset.infoAction === "about"
          ? "VisionVerify AI — Manisa Celal Bayar Üniversitesi Görüntü İşleme ve Görsel Doğrulama Projesi."
          : "Destek için 242804011@ogr.cbu.edu.tr üzerinden iletişime geçebilirsiniz.";
        VV.showToast(text, "info");
      });
    });
  });
})(window.VV);
