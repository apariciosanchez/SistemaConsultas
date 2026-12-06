class ClinicController {
  constructor(model, view) {
    this.model = model;
    this.view = view;
    this.currentModule = "dashboard";
    this.deferredInstallPrompt = null;

    this.editingAppointmentId = null;
    this.editingPatientId = null;
    this.editingConsultationId = null;
    this.editingUserId = null;

    this.apptFilter = "";
    this.pacFilter = "";
    this.consFilter = "";

    this.registerPWAEvents();
  }

  init() {
    if (this.model.session) {
      this.mountApp();
    } else {
      this.view.showAuthView("login");
    }
  }

  switchAuthTab(tab) {
    this.view.switchAuthTab(tab);
  }

  togglePasswordVisibility(inputId, btn) {
    const input = document.getElementById(inputId);
    if (!input) return;
    const isHidden = input.type === "password";
    input.type = isHidden ? "text" : "password";
    btn.textContent = isHidden ? "🙈" : "👁️";
  }

  handleLogin(event) {
    event.preventDefault();
    const username = document.getElementById("login-username").value;
    const password = document.getElementById("login-password").value;
    const res = this.model.authenticate(username, password);
    if (!res.ok) {
      this.view.showToast(res.message);
      return;
    }
    this.mountApp();
    this.view.showToast(`Bienvenido, ${res.user.name}`);
  }

  handlePublicRegister(event) {
    event.preventDefault();
    const name = document.getElementById("pub-reg-name").value.trim();
    const username = document.getElementById("pub-reg-username").value.trim();
    const password = document.getElementById("pub-reg-password").value;
    const res = this.model.registerUser({ name, username, password });
    if (!res.ok) {
      this.view.showToast(res.message);
      return;
    }
    event.target.reset();
    this.mountApp();
    this.view.showToast(`Cuenta creada. Bienvenido, ${name}`);
  }

  logout() {
    this.model.setSession(null);
    this.view.showAuthView("login");
  }

  openPatientPortalPreview() {
    this.model.setSession(null);
    this.view.showAuthView("patient");
  }

  handlePublicAppointment(event) {
    event.preventDefault();
    const name = document.getElementById("pub-nombre").value.trim();
    const phone = document.getElementById("pub-telefono").value.trim();
    const date = document.getElementById("pub-fecha").value;
    const time = document.getElementById("pub-hora").value;
    const reason = document.getElementById("pub-motivo").value.trim();
    const wantWhatsapp = document.getElementById("pub-whatsapp-check").checked;

    const { waUrl } = this.model.createPublicAppointment({ name, phone, date, time, reason, wantWhatsapp });
    this.view.showPublicBookingConfirmation(date, time, wantWhatsapp, waUrl);
    event.target.reset();
    document.getElementById("pub-whatsapp-check").checked = true;
    this.view.showToast("Cita agendada correctamente.");
  }

  mountApp() {
    const firstAllowed = ["dashboard", "appointments", "patients", "consultations", "users"].find((m) =>
      this.model.hasPermission(m)
    );
    this.currentModule = firstAllowed || "dashboard";
    this.view.showAppShell(this.model.session, this.currentModule);
    this.renderCurrentModule();
  }

  navigateTo(moduleKey) {
    if (!this.model.hasPermission(moduleKey)) {
      this.view.showToast("No tienes permiso para acceder a este módulo.");
      return;
    }
    this.currentModule = moduleKey;
    this.view.showAppShell(this.model.session, this.currentModule);
    this.renderCurrentModule();
  }

  toggleSidebar() {
    this.view.toggleSidebar();
  }

  renderCurrentModule() {
    this.view.renderModule(this.currentModule, {
      editingAppointmentId: this.editingAppointmentId,
      editingPatientId: this.editingPatientId,
      editingConsultationId: this.editingConsultationId,
      editingUserId: this.editingUserId,
      apptFilter: this.apptFilter,
      pacFilter: this.pacFilter,
      consFilter: this.consFilter
    });
  }

  // Citas
  onSelectPatientForAppt() {
    const id = document.getElementById("appt-patient").value;
    if (!id) return;
    const p = this.model.db.patients.find((item) => item.id === id);
    if (p) {
      document.getElementById("appt-name").value = p.name;
      document.getElementById("appt-phone").value = p.phone;
    }
  }

  onApptFilterInput(val) {
    this.apptFilter = val;
    this.renderCurrentModule();
  }

  startEditAppointment(id) {
    this.editingAppointmentId = id;
    this.renderCurrentModule();
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  editAppointmentFromDashboard(id) {
    this.editingAppointmentId = id;
    this.navigateTo("appointments");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  cancelEditAppointment() {
    this.editingAppointmentId = null;
    this.renderCurrentModule();
  }

  createAppointment(event) {
    event.preventDefault();
    const payload = {
      patientId: document.getElementById("appt-patient").value || null,
      patientName: document.getElementById("appt-name").value.trim(),
      phone: document.getElementById("appt-phone").value.trim(),
      date: document.getElementById("appt-date").value,
      time: document.getElementById("appt-time").value,
      status: document.getElementById("appt-status").value,
      reason: document.getElementById("appt-reason").value.trim(),
      wantWhatsapp: document.getElementById("appt-wa").checked
    };

    const mode = this.model.saveAppointment(payload, this.editingAppointmentId);
    this.editingAppointmentId = null;
    this.view.showToast(mode === "updated" ? "Cita actualizada y guardada." : "Cita agregada a la agenda.");
    this.renderCurrentModule();
  }

  changeAppointmentStatus(id, status) {
    this.model.updateAppointmentStatus(id, status);
    this.view.showToast(`Estado actualizado a ${status}`);
  }

  deleteAppointment(id) {
    if (this.editingAppointmentId === id) this.editingAppointmentId = null;
    this.model.deleteAppointment(id);
    this.view.showToast("Cita eliminada.");
    this.renderCurrentModule();
  }

  startConsultationFromAppointment(apptId) {
    const appt = this.model.db.appointments.find((a) => a.id === apptId);
    if (!appt) return;
    appt.status = "Completada";
    this.model.saveDB();
    this.navigateTo("consultations");
    setTimeout(() => {
      const sel = document.getElementById("cons-patient");
      const reasonInput = document.getElementById("cons-reason");
      if (sel && appt.patientId) sel.value = appt.patientId;
      if (reasonInput) reasonInput.value = appt.reason;
    }, 50);
  }

  // Pacientes
  onPacFilterInput(val) {
    this.pacFilter = val;
    this.renderCurrentModule();
  }

  startEditPatient(id) {
    this.editingPatientId = id;
    this.renderCurrentModule();
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  cancelEditPatient() {
    this.editingPatientId = null;
    this.renderCurrentModule();
  }

  createPatient(event) {
    event.preventDefault();
    const payload = {
      name: document.getElementById("pac-name").value.trim(),
      birthDate: document.getElementById("pac-birth").value,
      sex: document.getElementById("pac-sex").value,
      phone: document.getElementById("pac-phone").value.trim(),
      email: document.getElementById("pac-email").value.trim(),
      bloodType: document.getElementById("pac-blood").value,
      allergies: document.getElementById("pac-allergies").value.trim() || "Ninguna",
      notes: document.getElementById("pac-notes").value.trim()
    };

    const mode = this.model.savePatient(payload, this.editingPatientId);
    this.editingPatientId = null;
    this.view.showToast(mode === "updated" ? "Paciente actualizado y guardado." : "Paciente registrado.");
    this.renderCurrentModule();
  }

  deletePatient(id) {
    if (this.editingPatientId === id) this.editingPatientId = null;
    this.model.deletePatient(id);
    this.view.showToast("Paciente eliminado.");
    this.renderCurrentModule();
  }

  openPatientModal(id) {
    const p = this.model.db.patients.find((item) => item.id === id);
    if (!p) return;
    const history = this.model.hasPermission("consultations")
      ? this.model.db.consultations.filter((c) => c.patientId === p.id)
      : [];

    this.view.openModal(
      `Ficha de Paciente — ${p.name}`,
      `
        <p><b>Código:</b> ${this.view.escapeHTML(p.code)} | <b>Edad:</b> ${this.model.calculateAge(p.birthDate)} | <b>Tipo de sangre:</b> ${this.view.escapeHTML(p.bloodType)}</p>
        <p style="margin-top:6px"><b>Teléfono:</b> ${this.view.escapeHTML(p.phone)} | <b>Correo:</b> ${this.view.escapeHTML(p.email || "—")}</p>
        <p style="margin-top:6px"><b>Alergias:</b> ${this.view.escapeHTML(p.allergies || "—")}</p>
        <p style="margin-top:6px"><b>Notas:</b> ${this.view.escapeHTML(p.notes || "—")}</p>
        <hr style="margin:16px 0;border:none;border-top:1px solid var(--border)" />
        <h4 style="margin-bottom:10px">Historial de Consultas</h4>
        ${
          !this.model.hasPermission("consultations")
            ? `<p style="color:var(--muted)">Tu usuario no tiene permiso para ver detalles clínicos.</p>`
            : history.length
            ? history
                .map(
                  (c) => `
                  <div style="padding:10px;border:1px solid var(--border);border-radius:10px;margin-bottom:10px">
                    <b>${this.view.escapeHTML(c.date)}</b> — ${this.view.escapeHTML(c.diagnosis)}<br>
                    <span style="color:var(--muted);font-size:0.85rem">Motivo: ${this.view.escapeHTML(c.reason)} | Plan: ${this.view.escapeHTML(c.treatmentPlan)}</span>
                  </div>
                `
                )
                .join("")
            : `<p style="color:var(--muted)">Sin consultas registradas aún.</p>`
        }
        <div class="actions-cell" style="margin-top:14px">
          <button class="btn btn-primary btn-sm" onclick="controller.exportSinglePatientPDF('${p.id}')">Descargar Ficha PDF</button>
        </div>
      `
    );
  }

  // Consultas
  onConsFilterInput(val) {
    this.consFilter = val;
    this.renderCurrentModule();
  }

  addMedicineRow() {
    const container = document.getElementById("medicines-container");
    if (!container) return;
    const temp = document.createElement("div");
    temp.innerHTML = this.view.buildMedicineRowHTML();
    container.appendChild(temp.firstElementChild);
  }

  startEditConsultation(id) {
    this.editingConsultationId = id;
    this.renderCurrentModule();
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  cancelEditConsultation() {
    this.editingConsultationId = null;
    this.renderCurrentModule();
  }

  deleteConsultation(id) {
    if (this.editingConsultationId === id) this.editingConsultationId = null;
    this.model.deleteConsultation(id);
    this.view.showToast("Consulta eliminada del expediente.");
    this.renderCurrentModule();
  }

  createConsultation(event) {
    event.preventDefault();
    const patientId = document.getElementById("cons-patient").value;
    const patient = this.model.db.patients.find((p) => p.id === patientId);
    if (!patient) {
      this.view.showToast("Selecciona un paciente válido.");
      return;
    }

    const prescriptions = Array.from(document.querySelectorAll("#medicines-container .med-row"))
      .map((row) => ({
        medicine: row.querySelector(".med-name")?.value.trim() || "",
        dose: row.querySelector(".med-dose")?.value.trim() || "",
        frequency: row.querySelector(".med-freq")?.value.trim() || ""
      }))
      .filter((item) => item.medicine);

    const payload = {
      date: document.getElementById("cons-date").value,
      patientId: patient.id,
      patientName: patient.name,
      doctorName: document.getElementById("cons-doctor").value.trim() || this.model.config.medicoPrincipal,
      reason: document.getElementById("cons-reason").value.trim(),
      vitals: {
        bp: document.getElementById("vit-bp").value.trim(),
        hr: document.getElementById("vit-hr").value.trim(),
        temp: document.getElementById("vit-temp").value.trim(),
        weightKg: document.getElementById("vit-weight").value,
        heightCm: document.getElementById("vit-height").value
      },
      symptoms: document.getElementById("cons-symptoms").value.trim(),
      physicalExam: document.getElementById("cons-exam").value.trim(),
      diagnosis: document.getElementById("cons-diagnosis").value.trim(),
      treatmentPlan: document.getElementById("cons-plan").value.trim(),
      prescriptions
    };

    const mode = this.model.saveConsultation(payload, this.editingConsultationId);
    this.editingConsultationId = null;
    this.view.showToast(mode === "updated" ? "Consulta actualizada y guardada." : "Consulta guardada en el expediente.");
    this.renderCurrentModule();
  }

  openConsultationModal(id) {
    const c = this.model.db.consultations.find((item) => item.id === id);
    if (!c) return;
    const imc = this.model.calculateIMC(c.vitals?.weightKg, c.vitals?.heightCm);

    this.view.openModal(
      `Consulta Médica — ${c.patientName} (${c.date})`,
      `
        <p><b>Profesional:</b> ${this.view.escapeHTML(c.doctorName)} | <b>Motivo:</b> ${this.view.escapeHTML(c.reason)}</p>
        <p style="margin-top:8px"><b>Signos vitales:</b> PA ${this.view.escapeHTML(c.vitals?.bp || "—")}, FC ${this.view.escapeHTML(c.vitals?.hr || "—")}, Temp ${this.view.escapeHTML(c.vitals?.temp || "—")}, Peso ${this.view.escapeHTML(c.vitals?.weightKg || "—")} kg, Talla ${this.view.escapeHTML(c.vitals?.heightCm || "—")} cm, IMC: <b>${imc}</b></p>
        <p style="margin-top:8px"><b>Síntomas:</b> ${this.view.escapeHTML(c.symptoms)}</p>
        <p style="margin-top:8px"><b>Examen físico:</b> ${this.view.escapeHTML(c.physicalExam || "—")}</p>
        <p style="margin-top:8px"><b>Diagnóstico:</b> ${this.view.escapeHTML(c.diagnosis)}</p>
        <p style="margin-top:8px"><b>Plan / Indicaciones:</b> ${this.view.escapeHTML(c.treatmentPlan || "—")}</p>
        <h4 style="margin-top:14px;margin-bottom:6px">Receta</h4>
        ${
          c.prescriptions?.length
            ? `<ul>${c.prescriptions
                .map((m) => `<li><b>${this.view.escapeHTML(m.medicine)}</b> — ${this.view.escapeHTML(m.dose)} (${this.view.escapeHTML(m.frequency)})</li>`)
                .join("")}</ul>`
            : `<p style="color:var(--muted)">Sin medicamentos indicados.</p>`
        }
        <div class="actions-cell" style="margin-top:16px">
          <button class="btn btn-primary btn-sm" onclick="controller.exportSingleConsultationPDF('${c.id}')">Exportar Receta / Consulta PDF</button>
        </div>
      `
    );
  }

  // Usuarios y doctores
  setClinicDoctor(doctorName) {
    const clean = (doctorName || "").trim();
    if (!clean) {
      this.view.showToast("Escribe el nombre del doctor principal.");
      return;
    }
    this.model.setClinicDoctor(clean);
    this.view.showToast(`Doctor principal actualizado a: ${clean}`);
    this.renderCurrentModule();
  }

  quickAddDoctor(event) {
    event.preventDefault();
    const docNameInput = document.getElementById("quick-doc-name");
    const docSpecialtyInput = document.getElementById("quick-doc-role");
    const fullName = docNameInput.value.trim();
    const role = docSpecialtyInput.value.trim() || "Médico General";
    if (!fullName) return;

    const { username } = this.model.quickAddDoctor(fullName, role);
    docNameInput.value = "";
    docSpecialtyInput.value = "Médico General";
    this.view.showToast(`Doctor agregado (${fullName}) · Usuario inicial: ${username}`);
    this.renderCurrentModule();
  }

  startEditUser(userId) {
    this.editingUserId = userId;
    this.renderCurrentModule();
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  cancelEditUser() {
    this.editingUserId = null;
    this.renderCurrentModule();
  }

  createUser(event) {
    event.preventDefault();
    const name = document.getElementById("usr-name").value.trim();
    const role = document.getElementById("usr-role").value.trim();
    const username = document.getElementById("usr-username").value.trim();
    const password = document.getElementById("usr-password").value;

    const checkedKeys = new Set(
      Array.from(document.querySelectorAll(".new-usr-perm:checked")).map((cb) => cb.value)
    );
    const permissions = {};
    Object.keys(this.model.permissionLabels).forEach((key) => {
      permissions[key] = checkedKeys.has(key);
    });

    const res = this.model.saveUser({ name, role, username, password, permissions }, this.editingUserId);
    if (!res.ok) {
      this.view.showToast(res.message);
      return;
    }

    this.editingUserId = null;
    if (this.model.session) {
      this.view.showAppShell(this.model.session, this.currentModule);
    }
    this.view.showToast(res.mode === "updated" ? "Usuario actualizado y guardado." : "Usuario creado con sus permisos.");
    this.renderCurrentModule();
  }

  openUserPermissionsModal(userId) {
    const user = this.model.db.users.find((u) => u.id === userId);
    if (!user) return;

    this.view.openModal(
      `Privacidad y Accesos — ${user.name}`,
      `
        <form onsubmit="controller.saveUserPermissions(event, '${user.id}')">
          <p style="margin-bottom:12px;color:var(--muted);font-size:0.9rem">
            Marca exactamente qué módulos y datos clínicos puede ver o usar <b>${this.view.escapeHTML(user.name)}</b>:
          </p>
          <div class="permissions-grid">
            ${Object.entries(this.model.permissionLabels)
              .map(
                ([key, label]) => `
                <label class="checkbox-inline">
                  <input type="checkbox" class="edit-usr-perm" value="${key}" ${user.permissions?.[key] ? "checked" : ""} />
                  <span>${label}</span>
                </label>
              `
              )
              .join("")}
          </div>
          <button type="submit" class="btn btn-primary">Guardar Permisos</button>
        </form>
      `
    );
  }

  saveUserPermissions(event, userId) {
    event.preventDefault();
    const checked = new Set(
      Array.from(document.querySelectorAll(".edit-usr-perm:checked")).map((cb) => cb.value)
    );
    const permissions = {};
    Object.keys(this.model.permissionLabels).forEach((key) => {
      permissions[key] = checked.has(key);
    });

    this.model.updateUserPermissions(userId, permissions);
    this.view.closeModal();
    this.view.showToast("Permisos de privacidad actualizados.");
    this.mountApp();
  }

  toggleUserActive(userId) {
    const active = this.model.toggleUserActive(userId);
    if (typeof active === "boolean") {
      this.view.showToast(`Usuario ${active ? "activado" : "desactivado"}.`);
      this.renderCurrentModule();
    }
  }

  deleteUser(userId) {
    if (this.editingUserId === userId) this.editingUserId = null;
    this.model.deleteUser(userId);
    this.view.showToast("Usuario eliminado.");
    this.renderCurrentModule();
  }

  closeModal() {
    this.view.closeModal();
  }

  closeModalOnBackdrop(event) {
    if (event.target.id === "modal-backdrop") this.view.closeModal();
  }

  // PDF
  createPDFDoc(title) {
    const { jsPDF } = window.jspdf;
    const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
    doc.setFontSize(15);
    doc.setTextColor(15, 118, 110);
    doc.text(this.model.config.nombre, 14, 16);

    doc.setFontSize(11);
    doc.setTextColor(30, 41, 59);
    doc.text(title, 14, 23);

    doc.setFontSize(8.5);
    doc.setTextColor(100, 116, 139);
    doc.text(`Generado: ${new Date().toLocaleString()}`, 14, 29);
    return doc;
  }

  exportCurrentModulePDF() {
    if (this.currentModule === "dashboard") return this.exportDashboardPDF();
    if (this.currentModule === "appointments") return this.exportAppointmentsPDF();
    if (this.currentModule === "patients") return this.exportPatientsPDF();
    if (this.currentModule === "consultations") return this.exportConsultationsPDF();
    if (this.currentModule === "users") return this.exportUsersPDF();
  }

  exportDashboardPDF() {
    const doc = this.createPDFDoc("Reporte de Panel General y Citas");
    doc.autoTable({
      startY: 34,
      head: [["Fecha", "Hora", "Paciente", "Motivo", "Estado"]],
      body: this.model.db.appointments.map((a) => [a.date, a.time, a.patientName, a.reason, a.status])
    });
    doc.save("panel-consultorio.pdf");
    this.view.showToast("PDF del panel descargado.");
  }

  exportAppointmentsPDF() {
    const doc = this.createPDFDoc("Agenda de Citas Médicas");
    doc.autoTable({
      startY: 34,
      head: [["Fecha", "Hora", "Paciente", "Teléfono", "Motivo", "Estado"]],
      body: this.model.db.appointments.map((a) => [a.date, a.time, a.patientName, a.phone, a.reason, a.status])
    });
    doc.save("agenda-citas.pdf");
    this.view.showToast("PDF de agenda descargado.");
  }

  exportPatientsPDF() {
    const doc = this.createPDFDoc("Directorio de Pacientes");
    doc.autoTable({
      startY: 34,
      head: [["Código", "Nombre", "Edad", "Sangre", "Teléfono", "Alergias"]],
      body: this.model.db.patients.map((p) => [
        p.code,
        p.name,
        this.model.calculateAge(p.birthDate),
        p.bloodType,
        p.phone,
        p.allergies || "—"
      ])
    });
    doc.save("directorio-pacientes.pdf");
    this.view.showToast("PDF de pacientes descargado.");
  }

  exportSinglePatientPDF(id) {
    const p = this.model.db.patients.find((item) => item.id === id);
    if (!p) return;
    const doc = this.createPDFDoc(`Ficha de Paciente — ${p.name}`);
    doc.autoTable({
      startY: 34,
      head: [["Campo", "Detalle"]],
      body: [
        ["Código", p.code],
        ["Nombre completo", p.name],
        ["Edad", this.model.calculateAge(p.birthDate)],
        ["Sexo", p.sex],
        ["Teléfono", p.phone],
        ["Correo", p.email || "—"],
        ["Tipo de sangre", p.bloodType],
        ["Alergias", p.allergies || "—"],
        ["Notas / Antecedentes", p.notes || "—"]
      ]
    });
    doc.save(`ficha-${p.code}.pdf`);
    this.view.showToast("Ficha del paciente descargada en PDF.");
  }

  exportConsultationsPDF() {
    const doc = this.createPDFDoc("Registro de Consultas Médicas");
    doc.autoTable({
      startY: 34,
      head: [["Fecha", "Paciente", "Médico", "Motivo", "Diagnóstico"]],
      body: this.model.db.consultations.map((c) => [c.date, c.patientName, c.doctorName, c.reason, c.diagnosis])
    });
    doc.save("consultas-medicas.pdf");
    this.view.showToast("PDF de consultas descargado.");
  }

  exportSingleConsultationPDF(id) {
    const c = this.model.db.consultations.find((item) => item.id === id);
    if (!c) return;
    const imc = this.model.calculateIMC(c.vitals?.weightKg, c.vitals?.heightCm);
    const doc = this.createPDFDoc(`Consulta y Receta — ${c.patientName}`);

    doc.autoTable({
      startY: 34,
      head: [["Sección", "Detalle"]],
      body: [
        ["Fecha", c.date],
        ["Paciente", c.patientName],
        ["Profesional", c.doctorName],
        ["Motivo", c.reason],
        [
          "Signos vitales",
          `PA: ${c.vitals?.bp || "—"} | FC: ${c.vitals?.hr || "—"} | Temp: ${c.vitals?.temp || "—"} | IMC: ${imc}`
        ],
        ["Síntomas", c.symptoms],
        ["Examen físico", c.physicalExam || "—"],
        ["Diagnóstico", c.diagnosis],
        ["Plan / Indicaciones", c.treatmentPlan || "—"]
      ]
    });

    if (c.prescriptions?.length) {
      doc.autoTable({
        startY: doc.lastAutoTable.finalY + 8,
        head: [["Medicamento", "Dosis", "Frecuencia / Duración"]],
        body: c.prescriptions.map((m) => [m.medicine, m.dose, m.frequency])
      });
    }

    doc.save(`consulta-${c.date}-${c.patientName.replace(/\s+/g, "-").toLowerCase()}.pdf`);
    this.view.showToast("Receta / consulta exportada en PDF.");
  }

  exportUsersPDF() {
    const doc = this.createPDFDoc("Usuarios y Permisos de Privacidad");
    doc.autoTable({
      startY: 34,
      head: [["Nombre", "Usuario", "Rol", "Estado", "Accesos"]],
      body: this.model.db.users.map((u) => [
        u.name,
        u.username,
        u.role,
        u.active ? "Activo" : "Inactivo",
        Object.entries(u.permissions || {})
          .filter(([, ok]) => ok)
          .map(([k]) => this.model.permissionLabels[k] || k)
          .join(", ")
      ])
    });
    doc.save("usuarios-privacidad.pdf");
    this.view.showToast("PDF de usuarios descargado.");
  }

  // PWA
  registerPWAEvents() {
    if ("serviceWorker" in navigator) {
      window.addEventListener("load", () => {
        navigator.serviceWorker.register("./sw.js").catch(() => {});
      });
    }

    window.addEventListener("beforeinstallprompt", (e) => {
      e.preventDefault();
      this.deferredInstallPrompt = e;
      const btn = document.getElementById("install-app-btn");
      if (btn) btn.classList.remove("hidden");
    });
  }

  async installPWA() {
    if (!this.deferredInstallPrompt) return;
    this.deferredInstallPrompt.prompt();
    await this.deferredInstallPrompt.userChoice;
    this.deferredInstallPrompt = null;
    document.getElementById("install-app-btn")?.classList.add("hidden");
  }
}

const clinicModel = new ClinicModel();
const clinicView = new ClinicView(clinicModel);
const controller = new ClinicController(clinicModel, clinicView);
controller.init();