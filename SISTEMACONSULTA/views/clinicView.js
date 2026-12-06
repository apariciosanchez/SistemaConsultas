class ClinicView {
  constructor(model) {
    this.model = model;
  }

  escapeHTML(str = "") {
    return String(str)
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;")
      .replaceAll('"', "&quot;")
      .replaceAll("'", "&#039;");
  }

  showToast(msg) {
    const container = document.getElementById("toast-container");
    const el = document.createElement("div");
    el.className = "toast";
    el.textContent = msg;
    container.appendChild(el);
    setTimeout(() => el.remove(), 3200);
  }

  switchAuthTab(tab) {
    document.getElementById("tab-login").classList.toggle("active", tab === "login");
    document.getElementById("tab-register").classList.toggle("active", tab === "register");
    document.getElementById("tab-patient").classList.toggle("active", tab === "patient");

    document.getElementById("login-form").classList.toggle("active", tab === "login");
    document.getElementById("register-form").classList.toggle("active", tab === "register");
    document.getElementById("patient-booking-form").classList.toggle("active", tab === "patient");
  }

  showAuthView(tab = "login") {
    document.getElementById("app-shell").classList.add("hidden");
    document.getElementById("auth-view").classList.remove("hidden");
    this.switchAuthTab(tab);
  }

  showAppShell(session, currentModule) {
    document.getElementById("auth-view").classList.add("hidden");
    document.getElementById("app-shell").classList.remove("hidden");
    document.getElementById("clinic-wa-label").textContent = `WhatsApp: ${this.model.config.whatsappDisplay}`;
    document.getElementById("current-user-name").textContent = session.name;
    document.getElementById("current-user-role").textContent = session.role;

    document.querySelectorAll(".nav-item").forEach((btn) => {
      const mod = btn.dataset.module;
      btn.classList.toggle("hidden", !this.model.hasPermission(mod));
      btn.classList.toggle("active", mod === currentModule);
    });

    const titles = {
      dashboard: "Panel General",
      appointments: "Agenda de Citas",
      patients: "Registro de Pacientes",
      consultations: "Consultas Médicas y Expedientes",
      users: "Usuarios y Control de Privacidad"
    };
    document.getElementById("page-title").textContent = titles[currentModule] || "MediControl";
    document.getElementById("sidebar").classList.remove("open");
  }

  toggleSidebar() {
    document.getElementById("sidebar").classList.toggle("open");
  }

  showPublicBookingConfirmation(date, time, wantWhatsapp, waUrl) {
    const box = document.getElementById("public-confirmation-box");
    box.classList.remove("hidden");
    box.innerHTML = `
      <strong>¡Solicitud registrada!</strong>
      <p style="margin:6px 0 10px;">Cita agendada para el <b>${this.escapeHTML(date)}</b> a las <b>${this.escapeHTML(time)}</b>.</p>
      ${
        wantWhatsapp
          ? `<a href="${waUrl}" target="_blank" rel="noopener" class="btn btn-whatsapp btn-sm">Enviar por WhatsApp al Consultorio</a>`
          : `<span style="color:var(--muted);font-size:0.84rem;">No solicitaste envío por WhatsApp.</span>`
      }
    `;
  }

  openModal(title, htmlContent) {
    document.getElementById("modal-title").textContent = title;
    document.getElementById("modal-body").innerHTML = htmlContent;
    document.getElementById("modal-backdrop").classList.remove("hidden");
  }

  closeModal() {
    document.getElementById("modal-backdrop").classList.add("hidden");
  }

  renderModule(moduleKey, state = {}) {
    const area = document.getElementById("content-area");
    if (moduleKey === "dashboard") area.innerHTML = this.renderDashboard();
    if (moduleKey === "appointments") area.innerHTML = this.renderAppointments(state.editingAppointmentId, state.apptFilter || "");
    if (moduleKey === "patients") area.innerHTML = this.renderPatients(state.editingPatientId, state.pacFilter || "");
    if (moduleKey === "consultations") area.innerHTML = this.renderConsultations(state.editingConsultationId, state.consFilter || "");
    if (moduleKey === "users") area.innerHTML = this.renderUsers(state.editingUserId);
  }

  renderDashboard() {
    const db = this.model.db;
    const today = new Date().toISOString().split("T")[0];
    const todayAppts = db.appointments.filter((a) => a.date === today);
    const pendingAppts = db.appointments.filter((a) => a.status === "Pendiente");

    return `
      <div class="stats-grid">
        <div class="stat-card">
          <div class="stat-label">Pacientes Registrados</div>
          <div class="stat-value">${db.patients.length}</div>
        </div>
        <div class="stat-card">
          <div class="stat-label">Citas Hoy (${today})</div>
          <div class="stat-value">${todayAppts.length}</div>
        </div>
        <div class="stat-card">
          <div class="stat-label">Citas Pendientes</div>
          <div class="stat-value">${pendingAppts.length}</div>
        </div>
        <div class="stat-card">
          <div class="stat-label">Consultas Realizadas</div>
          <div class="stat-value">${this.model.hasPermission("consultations") ? db.consultations.length : "Restringido"}</div>
        </div>
      </div>

      <div class="card">
        <div class="card-header">
          <h3>Agenda Próxima</h3>
          <div class="actions-cell">
            <button class="btn btn-primary btn-sm" onclick="controller.navigateTo('appointments')">+ Nueva Cita</button>
            <button class="btn btn-outline btn-sm" onclick="controller.exportDashboardPDF()">PDF Resumen</button>
          </div>
        </div>
        <div class="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Fecha / Hora</th>
                <th>Paciente</th>
                <th>Motivo</th>
                <th>Origen</th>
                <th>Estado</th>
                <th>Acciones</th>
              </tr>
            </thead>
            <tbody>
              ${
                db.appointments.length
                  ? db.appointments
                      .slice(0, 8)
                      .map((a) => {
                        const waMsg = `Hola ${a.patientName}, le saludamos de ${this.model.config.nombre}. Le recordamos su cita el ${a.date} a las ${a.time} por: ${a.reason}.`;
                        return `
                          <tr>
                            <td><b>${this.escapeHTML(a.date)}</b><br><span style="color:var(--muted)">${this.escapeHTML(a.time)}</span></td>
                            <td><b>${this.escapeHTML(a.patientName)}</b><br><span style="color:var(--muted)">${this.escapeHTML(a.phone)}</span></td>
                            <td>${this.escapeHTML(a.reason)}</td>
                            <td>${this.escapeHTML(a.source)}</td>
                            <td><span class="badge badge-${a.status.toLowerCase()}">${this.escapeHTML(a.status)}</span></td>
                            <td>
                              <div class="actions-cell">
                                <button class="btn btn-ghost btn-sm" onclick="controller.editAppointmentFromDashboard('${a.id}')">Editar</button>
                                <a class="btn btn-whatsapp btn-sm" target="_blank" rel="noopener" href="${this.model.buildWhatsAppUrl(a.phone, waMsg)}">
                                  WhatsApp
                                </a>
                                <button class="btn btn-danger btn-sm" onclick="controller.deleteAppointment('${a.id}')">Eliminar</button>
                              </div>
                            </td>
                          </tr>
                        `;
                      })
                      .join("")
                  : `<tr><td colspan="6">No hay citas registradas.</td></tr>`
              }
            </tbody>
          </table>
        </div>
      </div>
    `;
  }

  renderAppointments(editingId, filterText = "") {
    const db = this.model.db;
    const editing = editingId ? db.appointments.find((a) => a.id === editingId) : null;
    const q = filterText.toLowerCase().trim();
    const list = q
      ? db.appointments.filter((a) => a.patientName.toLowerCase().includes(q) || a.reason.toLowerCase().includes(q))
      : db.appointments;

    return `
      <div class="card">
        <div class="card-header">
          <h3>${editing ? "Editar Cita Médica" : "Agendar Nueva Cita"}</h3>
          <button class="btn btn-outline btn-sm" onclick="controller.exportAppointmentsPDF()">Exportar Citas PDF</button>
        </div>
        <form onsubmit="controller.createAppointment(event)">
          <div class="form-grid-3">
            <div class="form-group">
              <label for="appt-patient">Paciente existente (opcional)</label>
              <select id="appt-patient" onchange="controller.onSelectPatientForAppt()">
                <option value="">— Escribir datos manualmente —</option>
                ${db.patients
                  .map((p) => `<option value="${p.id}" ${editing?.patientId === p.id ? "selected" : ""}>${this.escapeHTML(p.name)} (${this.escapeHTML(p.phone)})</option>`)
                  .join("")}
              </select>
            </div>
            <div class="form-group">
              <label for="appt-name">Nombre del paciente *</label>
              <input id="appt-name" type="text" required placeholder="Nombre completo" value="${this.escapeHTML(editing?.patientName || "")}" />
            </div>
            <div class="form-group">
              <label for="appt-phone">Teléfono / WhatsApp *</label>
              <input id="appt-phone" type="tel" required placeholder="Ej: 7788-1122" value="${this.escapeHTML(editing?.phone || "")}" />
            </div>
          </div>
          <div class="form-grid-3">
            <div class="form-group">
              <label for="appt-date">Fecha *</label>
              <input id="appt-date" type="date" required value="${this.escapeHTML(editing?.date || new Date().toISOString().split("T")[0])}" />
            </div>
            <div class="form-group">
              <label for="appt-time">Hora *</label>
              <input id="appt-time" type="time" required value="${this.escapeHTML(editing?.time || "10:00")}" />
            </div>
            <div class="form-group">
              <label for="appt-status">Estado</label>
              <select id="appt-status">
                ${["Confirmada", "Pendiente", "Completada", "Cancelada"]
                  .map((st) => `<option value="${st}" ${(editing?.status || "Confirmada") === st ? "selected" : ""}>${st}</option>`)
                  .join("")}
              </select>
            </div>
          </div>
          <div class="form-group">
            <label for="appt-reason">Motivo de consulta *</label>
            <input id="appt-reason" type="text" required placeholder="Ej: Control médico, dolor abdominal..." value="${this.escapeHTML(editing?.reason || "")}" />
          </div>
          <div class="form-group">
            <label class="checkbox-inline">
              <input id="appt-wa" type="checkbox" ${editing?.wantWhatsapp !== false ? "checked" : ""} />
              <span>Incluir botón rápido de envío por WhatsApp al paciente</span>
            </label>
          </div>
          <div class="actions-cell">
            <button type="submit" class="btn btn-primary">${editing ? "Guardar Cambios" : "Guardar Cita"}</button>
            ${editing ? `<button type="button" class="btn btn-outline" onclick="controller.cancelEditAppointment()">Cancelar</button>` : ""}
          </div>
        </form>
      </div>

      <div class="card">
        <div class="card-header">
          <h3>Listado de Citas</h3>
          <input id="appt-filter" type="text" style="max-width:260px" placeholder="Buscar por paciente o motivo..." value="${this.escapeHTML(filterText)}" oninput="controller.onApptFilterInput(this.value)" />
        </div>
        <div class="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Fecha & Hora</th>
                <th>Paciente</th>
                <th>Motivo</th>
                <th>Estado</th>
                <th>Acciones</th>
              </tr>
            </thead>
            <tbody>
              ${list
                .map((a) => {
                  const waText = `Hola ${a.patientName}, su cita en ${this.model.config.nombre} está programada para el ${a.date} a las ${a.time} (${a.reason}). Estado: ${a.status}.`;
                  return `
                    <tr>
                      <td><b>${this.escapeHTML(a.date)}</b> — ${this.escapeHTML(a.time)}<br><span style="color:var(--muted);font-size:0.8rem">${this.escapeHTML(a.source)}</span></td>
                      <td><b>${this.escapeHTML(a.patientName)}</b><br><span style="color:var(--muted);font-size:0.82rem">${this.escapeHTML(a.phone)}</span></td>
                      <td>${this.escapeHTML(a.reason)}</td>
                      <td>
                        <select onchange="controller.changeAppointmentStatus('${a.id}', this.value)" style="width:auto;padding:5px 8px">
                          ${["Pendiente", "Confirmada", "Completada", "Cancelada"]
                            .map((st) => `<option value="${st}" ${a.status === st ? "selected" : ""}>${st}</option>`)
                            .join("")}
                        </select>
                      </td>
                      <td>
                        <div class="actions-cell">
                          <button class="btn btn-ghost btn-sm" onclick="controller.startEditAppointment('${a.id}')">Editar</button>
                          ${
                            a.wantWhatsapp !== false
                              ? `<a class="btn btn-whatsapp btn-sm" target="_blank" rel="noopener" href="${this.model.buildWhatsAppUrl(a.phone, waText)}">WhatsApp</a>`
                              : ""
                          }
                          ${
                            this.model.hasPermission("consultations")
                              ? `<button class="btn btn-ghost btn-sm" onclick="controller.startConsultationFromAppointment('${a.id}')">Atender</button>`
                              : ""
                          }
                          <button class="btn btn-danger btn-sm" onclick="controller.deleteAppointment('${a.id}')">Eliminar</button>
                        </div>
                      </td>
                    </tr>
                  `;
                })
                .join("")}
            </tbody>
          </table>
        </div>
      </div>
    `;
  }

  renderPatients(editingId, filterText = "") {
    const db = this.model.db;
    const editing = editingId ? db.patients.find((p) => p.id === editingId) : null;
    const q = filterText.toLowerCase().trim();
    const list = q
      ? db.patients.filter(
          (p) => p.name.toLowerCase().includes(q) || p.code.toLowerCase().includes(q) || p.phone.toLowerCase().includes(q)
        )
      : db.patients;

    return `
      <div class="card">
        <div class="card-header">
          <h3>${editing ? "Editar Paciente" : "Registrar Nuevo Paciente"}</h3>
          <button class="btn btn-outline btn-sm" onclick="controller.exportPatientsPDF()">Exportar Directorio PDF</button>
        </div>
        <form onsubmit="controller.createPatient(event)">
          <div class="form-grid-3">
            <div class="form-group">
              <label for="pac-name">Nombre completo *</label>
              <input id="pac-name" type="text" required placeholder="Ej: Ana Gabriela López" value="${this.escapeHTML(editing?.name || "")}" />
            </div>
            <div class="form-group">
              <label for="pac-birth">Fecha de nacimiento</label>
              <input id="pac-birth" type="date" value="${this.escapeHTML(editing?.birthDate || "")}" />
            </div>
            <div class="form-group">
              <label for="pac-sex">Sexo</label>
              <select id="pac-sex">
                ${["Femenino", "Masculino", "Otro"]
                  .map((sx) => `<option value="${sx}" ${(editing?.sex || "Femenino") === sx ? "selected" : ""}>${sx}</option>`)
                  .join("")}
              </select>
            </div>
          </div>
          <div class="form-grid-3">
            <div class="form-group">
              <label for="pac-phone">Teléfono / WhatsApp *</label>
              <input id="pac-phone" type="tel" required placeholder="Ej: 7654-3210" value="${this.escapeHTML(editing?.phone || "")}" />
            </div>
            <div class="form-group">
              <label for="pac-email">Correo electrónico</label>
              <input id="pac-email" type="email" placeholder="correo@ejemplo.com" value="${this.escapeHTML(editing?.email || "")}" />
            </div>
            <div class="form-group">
              <label for="pac-blood">Tipo de sangre</label>
              <select id="pac-blood">
                ${["—", "O+", "O-", "A+", "A-", "B+", "B-", "AB+", "AB-"]
                  .map((bt) => `<option value="${bt}" ${(editing?.bloodType || "—") === bt ? "selected" : ""}>${bt}</option>`)
                  .join("")}
              </select>
            </div>
          </div>
          <div class="form-grid-2">
            <div class="form-group">
              <label for="pac-allergies">Alergias conocidas</label>
              <input id="pac-allergies" type="text" placeholder="Ej: AINES, polen, ninguna" value="${this.escapeHTML(editing?.allergies || "")}" />
            </div>
            <div class="form-group">
              <label for="pac-notes">Antecedentes / Notas</label>
              <input id="pac-notes" type="text" placeholder="Enfermedades crónicas, cirugía previa..." value="${this.escapeHTML(editing?.notes || "")}" />
            </div>
          </div>
          <div class="actions-cell">
            <button type="submit" class="btn btn-primary">${editing ? "Guardar Cambios" : "Guardar Paciente"}</button>
            ${editing ? `<button type="button" class="btn btn-outline" onclick="controller.cancelEditPatient()">Cancelar</button>` : ""}
          </div>
        </form>
      </div>

      <div class="card">
        <div class="card-header">
          <h3>Directorio de Pacientes (${db.patients.length})</h3>
          <input id="pac-search" type="text" style="max-width:260px" placeholder="Buscar por nombre o código..." value="${this.escapeHTML(filterText)}" oninput="controller.onPacFilterInput(this.value)" />
        </div>
        <div class="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Código</th>
                <th>Paciente</th>
                <th>Edad / Sangre</th>
                <th>Contacto</th>
                <th>Alergias</th>
                <th>Acciones</th>
              </tr>
            </thead>
            <tbody>
              ${list
                .map((p) => {
                  const waText = `Hola ${p.name}, le escribe ${this.model.config.nombre}. Quedamos a la orden para su seguimiento médico.`;
                  return `
                    <tr>
                      <td><b>${this.escapeHTML(p.code)}</b></td>
                      <td><b>${this.escapeHTML(p.name)}</b><br><span style="color:var(--muted);font-size:0.82rem">${this.escapeHTML(p.sex)}</span></td>
                      <td>${this.model.calculateAge(p.birthDate)}<br><span class="badge badge-pendiente">${this.escapeHTML(p.bloodType)}</span></td>
                      <td>${this.escapeHTML(p.phone)}<br><span style="color:var(--muted);font-size:0.82rem">${this.escapeHTML(p.email || "—")}</span></td>
                      <td>${this.escapeHTML(p.allergies || "—")}</td>
                      <td>
                        <div class="actions-cell">
                          <button class="btn btn-ghost btn-sm" onclick="controller.startEditPatient('${p.id}')">Editar</button>
                          <button class="btn btn-ghost btn-sm" onclick="controller.openPatientModal('${p.id}')">Ficha</button>
                          <button class="btn btn-outline btn-sm" onclick="controller.exportSinglePatientPDF('${p.id}')">PDF</button>
                          <a class="btn btn-whatsapp btn-sm" target="_blank" rel="noopener" href="${this.model.buildWhatsAppUrl(p.phone, waText)}">WhatsApp</a>
                          <button class="btn btn-danger btn-sm" onclick="controller.deletePatient('${p.id}')">Eliminar</button>
                        </div>
                      </td>
                    </tr>
                  `;
                })
                .join("")}
            </tbody>
          </table>
        </div>
      </div>
    `;
  }

  buildMedicineRowHTML(med = { medicine: "", dose: "", frequency: "" }) {
    return `
      <div class="med-row">
        <input type="text" class="med-name" placeholder="Medicamento (Ej: Ibuprofeno 400mg)" value="${this.escapeHTML(med.medicine || "")}" />
        <input type="text" class="med-dose" placeholder="Dosis (Ej: 1 tableta)" value="${this.escapeHTML(med.dose || "")}" />
        <input type="text" class="med-freq" placeholder="Frecuencia / Duración" value="${this.escapeHTML(med.frequency || "")}" />
        <button type="button" class="btn btn-danger btn-sm" onclick="this.parentElement.remove()">✕</button>
      </div>
    `;
  }

  renderConsultations(editingId, filterText = "") {
    const db = this.model.db;
    const editing = editingId ? db.consultations.find((c) => c.id === editingId) : null;
    const medsToRender =
      editing && Array.isArray(editing.prescriptions) && editing.prescriptions.length
        ? editing.prescriptions
        : [{ medicine: "", dose: "", frequency: "" }];

    const q = filterText.toLowerCase().trim();
    const list = q
      ? db.consultations.filter(
          (c) =>
            c.patientName.toLowerCase().includes(q) ||
            c.diagnosis.toLowerCase().includes(q) ||
            c.reason.toLowerCase().includes(q)
        )
      : db.consultations;

    return `
      <div class="card">
        <div class="card-header">
          <h3>${editing ? `Editar Consulta — ${this.escapeHTML(editing.patientName)}` : "Nueva Consulta Médica"}</h3>
          <button class="btn btn-outline btn-sm" onclick="controller.exportConsultationsPDF()">Exportar Consultas PDF</button>
        </div>
        <form onsubmit="controller.createConsultation(event)">
          <div class="form-grid-3">
            <div class="form-group">
              <label for="cons-patient">Paciente *</label>
              <select id="cons-patient" required>
                <option value="">Seleccione un paciente...</option>
                ${db.patients
                  .map(
                    (p) =>
                      `<option value="${p.id}" ${editing?.patientId === p.id ? "selected" : ""}>${this.escapeHTML(p.name)} (${this.escapeHTML(p.code)})</option>`
                  )
                  .join("")}
              </select>
            </div>
            <div class="form-group">
              <label for="cons-date">Fecha de consulta *</label>
              <input id="cons-date" type="date" required value="${this.escapeHTML(editing?.date || new Date().toISOString().split("T")[0])}" />
            </div>
            <div class="form-group">
              <label for="cons-doctor">Médico / Profesional</label>
              <input
                id="cons-doctor"
                type="text"
                list="doctors-datalist"
                value="${this.escapeHTML(editing?.doctorName || this.model.session?.name || this.model.config.medicoPrincipal)}"
                placeholder="Selecciona o escribe un doctor"
              />
              <datalist id="doctors-datalist">
                ${this.model
                  .getAvailableDoctors()
                  .map((doc) => `<option value="${this.escapeHTML(doc)}"></option>`)
                  .join("")}
              </datalist>
            </div>
          </div>

          <div class="form-group">
            <label for="cons-reason">Motivo de consulta *</label>
            <input id="cons-reason" type="text" required placeholder="Ej: Fiebre, tos seca, revisión post-operatoria..." value="${this.escapeHTML(editing?.reason || "")}" />
          </div>

          <label style="display:block;font-size:0.85rem;font-weight:600;margin-bottom:6px;color:#334155">
            Signos Vitales y Antropometría
          </label>
          <div class="form-grid-3">
            <div class="form-group">
              <label for="vit-bp">Presión arterial</label>
              <input id="vit-bp" type="text" placeholder="Ej: 120/80 mmHg" value="${this.escapeHTML(editing?.vitals?.bp || "")}" />
            </div>
            <div class="form-group">
              <label for="vit-hr">Frecuencia cardíaca</label>
              <input id="vit-hr" type="text" placeholder="Ej: 75 lpm" value="${this.escapeHTML(editing?.vitals?.hr || "")}" />
            </div>
            <div class="form-group">
              <label for="vit-temp">Temperatura</label>
              <input id="vit-temp" type="text" placeholder="Ej: 36.8 °C" value="${this.escapeHTML(editing?.vitals?.temp || "")}" />
            </div>
            <div class="form-group">
              <label for="vit-weight">Peso (kg)</label>
              <input id="vit-weight" type="number" step="0.1" placeholder="Ej: 70" value="${this.escapeHTML(editing?.vitals?.weightKg ?? "")}" />
            </div>
            <div class="form-group">
              <label for="vit-height">Estatura (cm)</label>
              <input id="vit-height" type="number" step="0.1" placeholder="Ej: 170" value="${this.escapeHTML(editing?.vitals?.heightCm ?? "")}" />
            </div>
          </div>

          <div class="form-grid-2">
            <div class="form-group">
              <label for="cons-symptoms">Síntomas / Historia de la enfermedad *</label>
              <textarea id="cons-symptoms" required placeholder="Inicio, evolución, intensidad, factores asociados...">${this.escapeHTML(editing?.symptoms || "")}</textarea>
            </div>
            <div class="form-group">
              <label for="cons-exam">Examen físico</label>
              <textarea id="cons-exam" placeholder="Hallazgos relevantes de la exploración física...">${this.escapeHTML(editing?.physicalExam || "")}</textarea>
            </div>
          </div>

          <div class="form-grid-2">
            <div class="form-group">
              <label for="cons-diagnosis">Diagnóstico clínico *</label>
              <textarea id="cons-diagnosis" required placeholder="Diagnóstico principal y secundarios...">${this.escapeHTML(editing?.diagnosis || "")}</textarea>
            </div>
            <div class="form-group">
              <label for="cons-plan">Plan de tratamiento e indicaciones</label>
              <textarea id="cons-plan" placeholder="Recomendaciones generales, reposo, exámenes, cita de control...">${this.escapeHTML(editing?.treatmentPlan || "")}</textarea>
            </div>
          </div>

          <div class="form-group">
            <div class="card-header" style="margin-bottom:8px">
              <label style="margin:0">Receta Médica / Medicamentos</label>
              <button type="button" class="btn btn-ghost btn-sm" onclick="controller.addMedicineRow()">+ Agregar medicamento</button>
            </div>
            <div id="medicines-container">
              ${medsToRender.map((m) => this.buildMedicineRowHTML(m)).join("")}
            </div>
          </div>

          <div class="actions-cell">
            <button type="submit" class="btn btn-primary">
              ${editing ? "Guardar Cambios de Consulta" : "Guardar Consulta y Receta"}
            </button>
            ${
              editing
                ? `<button type="button" class="btn btn-outline" onclick="controller.cancelEditConsultation()">Cancelar</button>`
                : ""
            }
          </div>
        </form>
      </div>

      <div class="card">
        <div class="card-header">
          <h3>Consultas Registradas (${db.consultations.length})</h3>
          <input id="cons-filter" type="text" style="max-width:260px" placeholder="Buscar por paciente o diagnóstico..." value="${this.escapeHTML(filterText)}" oninput="controller.onConsFilterInput(this.value)" />
        </div>
        <div class="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Fecha</th>
                <th>Paciente</th>
                <th>Signos / IMC</th>
                <th>Diagnóstico</th>
                <th>Acciones</th>
              </tr>
            </thead>
            <tbody>
              ${
                list.length
                  ? list
                      .map((c) => {
                        const imc = this.model.calculateIMC(c.vitals?.weightKg, c.vitals?.heightCm);
                        return `
                          <tr>
                            <td><b>${this.escapeHTML(c.date)}</b><br><span style="color:var(--muted);font-size:0.8rem">${this.escapeHTML(c.doctorName)}</span></td>
                            <td><b>${this.escapeHTML(c.patientName)}</b><br><span style="color:var(--muted);font-size:0.82rem">${this.escapeHTML(c.reason)}</span></td>
                            <td style="font-size:0.84rem">
                              PA: ${this.escapeHTML(c.vitals?.bp || "—")}<br>
                              FC: ${this.escapeHTML(c.vitals?.hr || "—")} | IMC: <b>${imc}</b>
                            </td>
                            <td>${this.escapeHTML(c.diagnosis)}</td>
                            <td>
                              <div class="actions-cell">
                                <button class="btn btn-ghost btn-sm" onclick="controller.startEditConsultation('${c.id}')">Editar</button>
                                <button class="btn btn-ghost btn-sm" onclick="controller.openConsultationModal('${c.id}')">Ver Todo</button>
                                <button class="btn btn-outline btn-sm" onclick="controller.exportSingleConsultationPDF('${c.id}')">Receta PDF</button>
                                <button class="btn btn-danger btn-sm" onclick="controller.deleteConsultation('${c.id}')">Eliminar</button>
                              </div>
                            </td>
                          </tr>
                        `;
                      })
                      .join("")
                  : `<tr><td colspan="5">No hay consultas registradas.</td></tr>`
              }
            </tbody>
          </table>
        </div>
      </div>
    `;
  }

  renderUsers(editingUserId) {
    const db = this.model.db;
    const labels = this.model.permissionLabels;
    const editingUser = editingUserId ? db.users.find((u) => u.id === editingUserId) : null;

    return `
      <div class="card">
        <div class="card-header">
          <h3>Doctor Principal y Registro Rápido de Doctores</h3>
        </div>
        <div class="form-grid-2" style="margin-bottom:8px">
          <div class="form-group" style="margin-bottom:0">
            <label for="main-doctor-input">Doctor principal del consultorio</label>
            <div class="actions-cell">
              <input
                id="main-doctor-input"
                type="text"
                value="${this.escapeHTML(this.model.config.medicoPrincipal)}"
                placeholder="Ej: Dra. Ana María Gómez"
              />
              <button
                type="button"
                class="btn btn-primary btn-sm"
                onclick="controller.setClinicDoctor(document.getElementById('main-doctor-input').value)"
              >
                Cambiar Doctor
              </button>
            </div>
          </div>

          <form onsubmit="controller.quickAddDoctor(event)" class="form-group" style="margin-bottom:0">
            <label>Agregar otro doctor rápidamente</label>
            <div class="actions-cell">
              <input id="quick-doc-name" type="text" required placeholder="Ej: Dr. Carlos Mendoza" style="flex:1;min-width:150px" />
              <input id="quick-doc-role" type="text" value="Médico General" placeholder="Especialidad / Rol" style="max-width:150px" />
              <button type="submit" class="btn btn-ghost btn-sm">+ Agregar Doctor</button>
            </div>
          </form>
        </div>
      </div>

      <div class="card">
        <div class="card-header">
          <h3>${editingUser ? `Editar Usuario — ${this.escapeHTML(editingUser.name)}` : "Crear Nuevo Usuario y Configurar Privacidad"}</h3>
          <button class="btn btn-outline btn-sm" onclick="controller.exportUsersPDF()">Exportar Usuarios PDF</button>
        </div>
        <form onsubmit="controller.createUser(event)">
          <div class="form-grid-2">
            <div class="form-group">
              <label for="usr-name">Nombre completo *</label>
              <input id="usr-name" type="text" required placeholder="Ej: Dra. Valeria Rivas" value="${this.escapeHTML(editingUser?.name || "")}" />
            </div>
            <div class="form-group">
              <label for="usr-role">Cargo / Rol (Ej: Médico, Doctor, Recepción) *</label>
              <input id="usr-role" type="text" required placeholder="Ej: Médico, Enfermería, Recepción" value="${this.escapeHTML(editingUser?.role || "")}" />
            </div>
          </div>
          <div class="form-grid-2">
            <div class="form-group">
              <label for="usr-username">Nombre de usuario *</label>
              <input id="usr-username" type="text" required placeholder="Ej: vrivas" value="${this.escapeHTML(editingUser?.username || "")}" />
            </div>
            <div class="form-group">
              <label for="usr-password">${editingUser ? "Nueva contraseña (dejar vacío para conservar)" : "Contraseña *"}</label>
              <div class="password-wrapper">
                <input
                  id="usr-password"
                  type="password"
                  ${editingUser ? "" : "required"}
                  placeholder="${editingUser ? "Escribe solo si deseas cambiarla" : "Mínimo 4 caracteres"}"
                />
                <button
                  type="button"
                  class="toggle-password-btn"
                  onclick="controller.togglePasswordVisibility('usr-password', this)"
                  aria-label="Mostrar u ocultar contraseña"
                >
                  👁️
                </button>
              </div>
            </div>
          </div>

          <label style="display:block;font-size:0.85rem;font-weight:600;margin-bottom:6px;color:#334155">
            Permisos de Privacidad y Acceso por Módulo
          </label>
          <div class="permissions-grid">
            ${Object.entries(labels)
              .map(([key, label]) => {
                const isChecked = editingUser ? Boolean(editingUser.permissions?.[key]) : key !== "users";
                return `
                  <label class="checkbox-inline">
                    <input type="checkbox" class="new-usr-perm" value="${key}" ${isChecked ? "checked" : ""} />
                    <span>${label}</span>
                  </label>
                `;
              })
              .join("")}
          </div>
          <div class="actions-cell">
            <button type="submit" class="btn btn-primary">${editingUser ? "Guardar Cambios de Usuario" : "Crear Usuario"}</button>
            ${editingUser ? `<button type="button" class="btn btn-outline" onclick="controller.cancelEditUser()">Cancelar</button>` : ""}
          </div>
        </form>
      </div>

      <div class="card">
        <div class="card-header">
          <h3>Usuarios del Sistema (${db.users.length})</h3>
        </div>
        <div class="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Usuario</th>
                <th>Rol / Estado</th>
                <th>Accesos Habilitados</th>
                <th>Acciones</th>
              </tr>
            </thead>
            <tbody>
              ${db.users
                .map((u) => {
                  const enabledList = Object.entries(u.permissions || {})
                    .filter(([, allowed]) => allowed)
                    .map(([key]) => labels[key] || key);
                  return `
                    <tr>
                      <td><b>${this.escapeHTML(u.name)}</b><br><span style="color:var(--muted);font-size:0.82rem">@${this.escapeHTML(u.username)}</span></td>
                      <td>
                        ${this.escapeHTML(u.role)}<br>
                        <span class="badge ${u.active ? "badge-activo" : "badge-inactivo"}">${u.active ? "Activo" : "Inactivo"}</span>
                      </td>
                      <td style="font-size:0.84rem">${this.escapeHTML(enabledList.join(" · ") || "Sin accesos")}</td>
                      <td>
                        <div class="actions-cell">
                          <button class="btn btn-ghost btn-sm" onclick="controller.startEditUser('${u.id}')">Editar</button>
                          <button class="btn btn-ghost btn-sm" onclick="controller.openUserPermissionsModal('${u.id}')">Privacidad</button>
                          ${
                            u.id !== "usr-1"
                              ? `
                                <button class="btn btn-outline btn-sm" onclick="controller.toggleUserActive('${u.id}')">
                                  ${u.active ? "Desactivar" : "Activar"}
                                </button>
                                <button class="btn btn-danger btn-sm" onclick="controller.deleteUser('${u.id}')">Eliminar</button>
                              `
                              : ""
                          }
                        </div>
                      </td>
                    </tr>
                  `;
                })
                .join("")}
            </tbody>
          </table>
        </div>
      </div>
    `;
  }
}