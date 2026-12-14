"use strict";

/**
 * VisionVerify AI — Account & Settings Controller (settings.html)
 */

(function initSettingsPage(VV) {
  const dom = {};

  function cacheDom() {
    const ids = {
      avatarImg: "settings-avatar-img",
      profileName: "settings-profile-name",
      profileEmail: "settings-profile-email",
      navName: "nav-user-name",
      accountForm: "settings-account-form",
      fullname: "set-fullname",
      email: "set-email",
      autoPdf: "pref-auto-pdf",
      saveHistory: "pref-save-history",
      emailAlerts: "pref-email-alerts",
      defaultMode: "pref-default-mode",
      passwordForm: "settings-password-form",
      pwdNew: "pwd-new",
      pwdConfirm: "pwd-confirm",
      engineForm: "settings-engine-form",
      hardware: "pref-hardware",
      confidence: "pref-confidence",
      confidenceVal: "pref-confidence-val",
    };
    Object.entries(ids).forEach(([k, id]) => {
      dom[k] = document.getElementById(id);
    });
  }

  function hydrateForm() {
    const user = VV.store.getUser();
    const prefs = VV.store.getPrefs();

    dom.profileName.textContent = user.fullName;
    dom.profileEmail.textContent = user.email;
    if (dom.navName) {
      dom.navName.textContent = user.fullName;
    }

    dom.fullname.value = user.fullName;
    dom.email.value = user.email;
    dom.autoPdf.checked = prefs.autoPdf;
    dom.saveHistory.checked = prefs.saveHistory;
    dom.emailAlerts.checked = prefs.emailAlerts;
    dom.defaultMode.value = prefs.defaultMode;
    dom.hardware.value = prefs.hardwarePolicy;
    dom.confidence.value = String(prefs.minConfidence);
    dom.confidenceVal.textContent = `%${prefs.minConfidence}`;
  }

  function switchTab(tabName) {
    document.querySelectorAll("[data-settings-tab]").forEach((btn) => {
      const active = btn.dataset.settingsTab === tabName;
      btn.classList.toggle("active", active);
      btn.setAttribute("aria-selected", String(active));
    });
    document.querySelectorAll("[data-settings-pane]").forEach((pane) => {
      pane.classList.toggle("hidden", pane.dataset.settingsPane !== tabName);
    });
  }

  document.addEventListener("DOMContentLoaded", () => {
    const { avatarUrl } = VV.initSharedChrome();
    cacheDom();
    dom.avatarImg.src = avatarUrl;
    hydrateForm();

    document.querySelectorAll("[data-settings-tab]").forEach((btn) => {
      btn.addEventListener("click", () => switchTab(btn.dataset.settingsTab));
    });

    dom.accountForm.addEventListener("submit", (e) => {
      e.preventDefault();
      const user = VV.store.getUser();
      VV.store.saveUser({
        ...user,
        fullName: dom.fullname.value.trim() || user.fullName,
        email: dom.email.value.trim() || user.email,
      });

      const prefs = VV.store.getPrefs();
      VV.store.savePrefs({
        ...prefs,
        autoPdf: dom.autoPdf.checked,
        saveHistory: dom.saveHistory.checked,
        emailAlerts: dom.emailAlerts.checked,
        defaultMode: dom.defaultMode.value,
      });

      hydrateForm();
      VV.showToast("Hesap bilgileri ve tercihler kaydedildi.", "success");
    });

    dom.passwordForm.addEventListener("submit", (e) => {
      e.preventDefault();
      if (dom.pwdNew.value !== dom.pwdConfirm.value) {
        VV.showToast("Yeni şifreler birbiriyle eşleşmiyor.", "error");
        return;
      }
      dom.passwordForm.reset();
      VV.showToast("Şifreniz başarıyla güncellendi (Demo).", "success");
    });

    dom.confidence.addEventListener("input", () => {
      dom.confidenceVal.textContent = `%${dom.confidence.value}`;
    });

    dom.engineForm.addEventListener("submit", (e) => {
      e.preventDefault();
      const prefs = VV.store.getPrefs();
      VV.store.savePrefs({
        ...prefs,
        hardwarePolicy: dom.hardware.value,
        minConfidence: Number(dom.confidence.value),
      });
      VV.showToast("Model ve donanım tercihleri kaydedildi.", "success");
    });
  });
})(window.VV);
