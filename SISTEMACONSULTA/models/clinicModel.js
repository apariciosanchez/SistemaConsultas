class ClinicModel {
  constructor() {
    this.storageKey = "medicontrol_db_v1";
    this.sessionKey = "medicontrol_session_v1";

    this.config = {
      nombre: "MediControl Clínica & Consultorio",
      whatsapp: "50370000000",
      whatsappDisplay: "+503 7000-0000",
      medicoPrincipal: "Dr. Oscar Mauricio Sánchez"
    };

    this.permissionLabels = {
      dashboard: "Ver Panel General",
      appointments: "Gestionar Agenda de Citas",
      patients: "Ver / Registrar Pacientes",
      consultations: "Expedientes y Consultas",
      users: "Administrar Usuarios y Privacidad"
    };

    this.db = this.loadDB();
    this.session = this.loadSession();
  }

  defaultSeedData() {
    const today = new Date().toISOString().split("T")[0];
    return {
      clinicDoctor: "Dr. Oscar Mauricio Sánchez",
      users: [
        {
          id: "usr-1",
          name: "Dr. Oscar Mauricio Sánchez",
          username: "admin",
          password: "admin123",
          role: "Médico Administrador",
          active: true,
          permissions: {
            dashboard: true,
            appointments: true,
            patients: true,
            consultations: true,
            users: true
          }
        },
        {
          id: "usr-2",
          name: "Karla Méndez",
          username: "recepcion",
          password: "cita123",
          role: "Recepción y Citas",
          active: true,
          permissions: {
            dashboard: true,
            appointments: true,
            patients: true,
            consultations: false,
            users: false
          }
        },
        {
          id: "usr-3",
          name: "Enf. Luis Rivera",
          username: "enfermeria",
          password: "enf123",
          role: "Enfermería",
          active: true,
          permissions: {
            dashboard: true,
            appointments: true,
            patients: true,
            consultations: true,
            users: false
          }
        }
      ],
      patients: [
        {
          id: "pac-1",
          code: "PAC-001",
          name: "Sofía Alejandra Martínez",
          birthDate: "1994-06-18",
          sex: "Femenino",
          phone: "7890-1122",
          email: "sofia.mtz@example.com",
          bloodType: "O+",
          allergies: "Penicilina",
          notes: "Control preventivo anual"
        },
        {
          id: "pac-2",
          code: "PAC-002",
          name: "Carlos Eduardo Vásquez",
          birthDate: "1988-02-10",
          sex: "Masculino",
          phone: "7123-4567",
          email: "cvasquez@example.com",
          bloodType: "A+",
          allergies: "Ninguna conocida",
          notes: "Seguimiento de presión arterial"
        }
      ],
      appointments: [
        {
          id: "cit-1",
          patientId: "pac-1",
          patientName: "Sofía Alejandra Martínez",
          phone: "7890-1122",
          date: today,
          time: "09:30",
          reason: "Chequeo general y fatiga",
          status: "Confirmada",
          source: "Recepción",
          wantWhatsapp: true
        },
        {
          id: "cit-2",
          patientId: "pac-2",
          patientName: "Carlos Eduardo Vásquez",
          phone: "7123-4567",
          date: today,
          time: "11:00",
          reason: "Control de presión y exámenes",
          status: "Pendiente",
          source: "Portal Paciente",
          wantWhatsapp: true
        }
      ],
      consultations: [
        {
          id: "con-1",
          date: today,
          patientId: "pac-1",
          patientName: "Sofía Alejandra Martínez",
          doctorName: "Dr. Oscar Mauricio Sánchez",
          reason: "Chequeo general",
          vitals: {
            bp: "118/76 mmHg",
            hr: "72 lpm",
            temp: "36.6 °C",
            weightKg: 62,
            heightCm: 165
          },
          symptoms: "Cansancio leve por las tardes desde hace 5 días.",
          physicalExam: "Paciente consciente, orientada, hidratada, cardiopulmonar sin ruidos agregados.",
          diagnosis: "Fatiga leve asociada a estrés laboral; sin signos de alarma.",
          treatmentPlan: "Hidratación adecuada, higiene del sueño y control en 15 días.",
          prescriptions: [
            { medicine: "Complejo B", dose: "1 tableta", frequency: "Cada 24 horas por 15 días" }
          ]
        }
      ]
    };
  }

  loadDB() {
    try {
      const raw = localStorage.getItem(this.storageKey);
      if (!raw) {
        const seed = this.defaultSeedData();
        localStorage.setItem(this.storageKey, JSON.stringify(seed));
        return seed;
      }
      const parsed = JSON.parse(raw);
      if (parsed.clinicDoctor) {
        this.config.medicoPrincipal = parsed.clinicDoctor;
      }
      return parsed;
    } catch {
      return this.defaultSeedData();
    }
  }

  saveDB() {
    this.db.clinicDoctor = this.config.medicoPrincipal;
    localStorage.setItem(this.storageKey, JSON.stringify(this.db));
  }

  loadSession() {
    try {
      const raw = sessionStorage.getItem(this.sessionKey);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  }

  setSession(user) {
    this.session = user;
    if (user) {
      sessionStorage.setItem(this.sessionKey, JSON.stringify(user));
    } else {
      sessionStorage.removeItem(this.sessionKey);
    }
  }

  calculateAge(birthDate) {
    if (!birthDate) return "—";
    const dob = new Date(birthDate + "T00:00:00");
    const now = new Date();
    let age = now.getFullYear() - dob.getFullYear();
    const m = now.getMonth() - dob.getMonth();
    if (m < 0 || (m === 0 && now.getDate() < dob.getDate())) age--;
    return age >= 0 ? `${age} años` : "—";
  }

  calculateIMC(weightKg, heightCm) {
    const w = parseFloat(weightKg);
    const h = parseFloat(heightCm) / 100;
    if (!w || !h || h <= 0) return "—";
    return (w / (h * h)).toFixed(1);
  }

  cleanPhoneForWA(phone = "") {
    const digits = String(phone).replace(/\D/g, "");
    if (!digits) return this.config.whatsapp;
    return digits.length === 8 ? `503${digits}` : digits;
  }

  buildWhatsAppUrl(phone, text) {
    const target = this.cleanPhoneForWA(phone);
    return `https://wa.me/${target}?text=${encodeURIComponent(text)}`;
  }

  hasPermission(moduleKey) {
    if (!this.session) return false;
    const freshUser = this.db.users.find((u) => u.id === this.session.id) || this.session;
    return Boolean(freshUser.permissions && freshUser.permissions[moduleKey]);
  }

  getAvailableDoctors() {
    const doctorsFromUsers = this.db.users
      .filter((u) => u.active && /m[eé]dico|doctor|dra?\.?/i.test(`${u.role} ${u.name}`))
      .map((u) => u.name);

    return Array.from(new Set([this.config.medicoPrincipal, ...doctorsFromUsers].filter(Boolean)));
  }

  authenticate(username, password) {
    const cleanUser = (username || "").trim().toLowerCase();
    const user = this.db.users.find(
      (u) => u.username.toLowerCase() === cleanUser && u.password === password
    );
    if (!user) return { ok: false, message: "Usuario o contraseña incorrectos." };
    if (!user.active) return { ok: false, message: "Este usuario está deshabilitado." };
    this.setSession(user);
    return { ok: true, user };
  }

  registerUser({ name, username, password }) {
    if (this.db.users.some((u) => u.username.toLowerCase() === username.toLowerCase())) {
      return { ok: false, message: "Ese nombre de usuario ya existe." };
    }
    const newUser = {
      id: `usr-${Date.now()}`,
      name,
      username,
      password,
      role: "Personal Clínico",
      active: true,
      permissions: {
        dashboard: true,
        appointments: true,
        patients: true,
        consultations: true,
        users: false
      }
    };
    this.db.users.push(newUser);
    this.saveDB();
    this.setSession(newUser);
    return { ok: true, user: newUser };
  }

  createPublicAppointment({ name, phone, date, time, reason, wantWhatsapp }) {
    let existingPatient = this.db.patients.find(
      (p) => p.name.toLowerCase() === name.toLowerCase() || p.phone === phone
    );

    if (!existingPatient) {
      const nextNum = String(this.db.patients.length + 1).padStart(3, "0");
      existingPatient = {
        id: `pac-${Date.now()}`,
        code: `PAC-${nextNum}`,
        name,
        birthDate: "",
        sex: "No especificado",
        phone,
        email: "",
        bloodType: "—",
        allergies: "Por confirmar",
        notes: "Registrado desde portal de citas en línea"
      };
      this.db.patients.unshift(existingPatient);
    }

    const appt = {
      id: `cit-${Date.now()}`,
      patientId: existingPatient.id,
      patientName: name,
      phone,
      date,
      time,
      reason,
      status: "Pendiente",
      source: "Portal Paciente",
      wantWhatsapp
    };

    this.db.appointments.unshift(appt);
    this.saveDB();

    const msg = `Hola ${this.config.nombre}, solicito confirmar mi cita:\n• Paciente: ${name}\n• Teléfono: ${phone}\n• Fecha: ${date}\n• Hora: ${time}\n• Motivo: ${reason}`;
    return { appt, waUrl: this.buildWhatsAppUrl(this.config.whatsapp, msg) };
  }

  saveAppointment(payload, editingId = null) {
    if (editingId) {
      const idx = this.db.appointments.findIndex((a) => a.id === editingId);
      if (idx !== -1) {
        this.db.appointments[idx] = { ...this.db.appointments[idx], ...payload };
      }
      this.saveDB();
      return "updated";
    }
    this.db.appointments.unshift({
      id: `cit-${Date.now()}`,
      ...payload,
      source: this.session?.name || "Consultorio"
    });
    this.saveDB();
    return "created";
  }

  updateAppointmentStatus(id, status) {
    const appt = this.db.appointments.find((a) => a.id === id);
    if (appt) {
      appt.status = status;
      this.saveDB();
    }
  }

  deleteAppointment(id) {
    this.db.appointments = this.db.appointments.filter((a) => a.id !== id);
    this.saveDB();
  }

  savePatient(payload, editingId = null) {
    if (editingId) {
      const idx = this.db.patients.findIndex((p) => p.id === editingId);
      if (idx !== -1) {
        this.db.patients[idx] = { ...this.db.patients[idx], ...payload };
      }
      this.saveDB();
      return "updated";
    }
    const nextNum = String(this.db.patients.length + 1).padStart(3, "0");
    this.db.patients.unshift({
      id: `pac-${Date.now()}`,
      code: `PAC-${nextNum}`,
      ...payload
    });
    this.saveDB();
    return "created";
  }

  deletePatient(id) {
    this.db.patients = this.db.patients.filter((p) => p.id !== id);
    this.saveDB();
  }

  saveConsultation(payload, editingId = null) {
    if (editingId) {
      const idx = this.db.consultations.findIndex((c) => c.id === editingId);
      if (idx !== -1) {
        this.db.consultations[idx] = { ...this.db.consultations[idx], ...payload };
      }
      this.saveDB();
      return "updated";
    }
    this.db.consultations.unshift({
      id: `con-${Date.now()}`,
      ...payload
    });
    this.saveDB();
    return "created";
  }

  deleteConsultation(id) {
    this.db.consultations = this.db.consultations.filter((c) => c.id !== id);
    this.saveDB();
  }

  setClinicDoctor(doctorName) {
    this.config.medicoPrincipal = doctorName;
    this.saveDB();
  }

  quickAddDoctor(fullName, role) {
    const baseUsername =
      fullName
        .toLowerCase()
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .replace(/[^a-z0-9]/g, "")
        .slice(0, 12) || `dr${Date.now()}`;

    let username = baseUsername;
    let counter = 1;
    while (this.db.users.some((u) => u.username.toLowerCase() === username.toLowerCase())) {
      username = `${baseUsername}${counter++}`;
    }

    this.db.users.push({
      id: `usr-${Date.now()}`,
      name: fullName,
      username,
      password: "1234",
      role: role || "Médico General",
      active: true,
      permissions: {
        dashboard: true,
        appointments: true,
        patients: true,
        consultations: true,
        users: false
      }
    });

    if (!this.config.medicoPrincipal) {
      this.config.medicoPrincipal = fullName;
    }

    this.saveDB();
    return { username };
  }

  saveUser({ name, role, username, password, permissions }, editingId = null) {
    const duplicate = this.db.users.some(
      (u) => u.username.toLowerCase() === username.toLowerCase() && u.id !== editingId
    );
    if (duplicate) {
      return { ok: false, message: "Ese nombre de usuario ya existe." };
    }

    if (editingId) {
      const idx = this.db.users.findIndex((u) => u.id === editingId);
      if (idx !== -1) {
        const prev = this.db.users[idx];
        const updatedUser = {
          ...prev,
          name,
          role,
          username,
          password: password ? password : prev.password,
          permissions
        };
        this.db.users[idx] = updatedUser;
        if (this.session && this.session.id === updatedUser.id) {
          this.setSession(updatedUser);
        }
      }
      this.saveDB();
      return { ok: true, mode: "updated" };
    }

    this.db.users.push({
      id: `usr-${Date.now()}`,
      name,
      role,
      username,
      password,
      active: true,
      permissions
    });
    this.saveDB();
    return { ok: true, mode: "created" };
  }

  updateUserPermissions(userId, permissions) {
    const user = this.db.users.find((u) => u.id === userId);
    if (!user) return;
    user.permissions = permissions;
    if (this.session && this.session.id === user.id) {
      this.setSession(user);
    }
    this.saveDB();
  }

  toggleUserActive(userId) {
    const user = this.db.users.find((u) => u.id === userId);
    if (!user || user.id === "usr-1") return;
    user.active = !user.active;
    this.saveDB();
    return user.active;
  }

  deleteUser(userId) {
    if (userId === "usr-1") return;
    this.db.users = this.db.users.filter((u) => u.id !== userId);
    this.saveDB();
  }
}