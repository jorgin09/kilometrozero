// Conecta la página con Firebase: cuentas, base de datos y descargas.
(() => {
  const V = '13.5.1', SDK = `https://www.gstatic.com/firebasejs/${V}/firebase-`;
  const LOCAL = ['localhost', '127.0.0.1'].includes(location.hostname);
  const RETOS = ['tres3', 'cierre5', 'diez10', 'doce12'];
  const AQUI = document.currentScript.src;
  const $ = i => document.getElementById(i);
  const BORRADOR = ['nombre', 'ciudad', 'reto', 'talla', 'direccion', 'telefono'];

  const foto = (id, d) => ({ id, exists: d !== undefined, data: () => d, metadata: { fromCache: false, hasPendingWrites: false } });
  const lista = m => ({ docs: Object.entries(m).map(([id, d]) => foto(id, d)), metadata: { fromCache: false } });
  const error = e => ({ code: /permission-denied|invalid-argument/.test(e?.code || '') ? 'invalid_argument' : 'unavailable', message: String(e?.message || e) });

  const inicio = (async () => {
    const [A, U, F] = await Promise.all(['app', 'auth', 'firestore'].map(m => import(SDK + m + '.js')));
    // En otro hosting, la configuración va en firebase-web.json; en Firebase Hosting se lee sola.
    const lee = async u => { try { const r = await fetch(u), c = r.ok ? await r.json() : null; return c?.projectId ? c : null; } catch { return null; } };
    const conf = await lee(new URL('firebase-web.json', AQUI)) || await lee('/__/firebase/init.json');
    if (!conf) throw new Error('Falta la configuración de Firebase.');
    const app = A.initializeApp(conf), auth = U.getAuth(app), base = F.getFirestore(app);
    auth.languageCode = 'es';
    if (LOCAL) { U.connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true }); F.connectFirestoreEmulator(base, '127.0.0.1', 8080); }
    await auth.authStateReady();
    const yo = auth.currentUser, uid = yo?.uid ?? null;
    let admin = false;
    if (uid) try { admin = (await F.getDoc(F.doc(base, 'admins', uid))).exists(); } catch {}

    cuenta(U, auth, yo);
    U.onAuthStateChanged(auth, u => { if ((u?.uid ?? null) !== uid) { guardaBorrador(); location.reload(); } });

    const uno = (ruta, si, no) => F.onSnapshot(F.doc(base, ruta), s => si(s.data()), e => no?.(error(e)));
    const todos = (col, si, no) => F.onSnapshot(F.collection(base, col), s => si(Object.fromEntries(s.docs.map(d => [d.id, d.data()]))), e => no?.(error(e)));

    // Lo público va en un solo documento: así cada visita gasta una lectura y no una por corredor.
    const sync = { corredores: null, validados: null, ultimo: undefined, reloj: 0 };
    function resumen() {
      const { corredores: c, validados: v } = sync;
      return JSON.stringify({
        corredores: Object.fromEntries(Object.entries(c).filter(([, x]) => Object.keys(x.carreras || {}).length).map(([u, x]) => {
          const corrio = Object.values(x.carreras).some(m => m.seg > 0);
          return [u, { nombre: corrio ? x.nombre : '', ciudad: corrio ? x.ciudad : '', carreras: Object.fromEntries(Object.entries(x.carreras).map(([id, m]) => [id, m.seg > 0 ? { dorsal: m.dorsal, seg: m.seg, cinta: !!m.cinta } : { dorsal: m.dorsal }])) }];
        })), validados: v
      });
    }
    function publica() {
      if (!admin || !sync.corredores || !sync.validados || sync.ultimo === undefined) return;
      clearTimeout(sync.reloj);
      sync.reloj = setTimeout(async () => {
        const json = resumen(); if (json === sync.ultimo) return;
        try { await F.setDoc(F.doc(base, 'publico', 'clasificacion'), { json, fecha: F.serverTimestamp() }); } catch (e) { console.error('No se actualizó la clasificación pública', e); }
      }, 1500);
    }
    if (admin) uno('publico/clasificacion', d => { sync.ultimo = d?.json ?? ''; publica(); });

    // Público + lo propio en vivo, para quien no es de la organización.
    function mezcla(cual, si, no) {
      let pub, mio, a = false, b = !uid;
      const sale = () => { if (!a || !b) return; const m = { ...(pub || {}) }; if (uid) { delete m[uid]; if (mio) m[uid] = mio; } si(lista(m)); };
      const p = uno('publico/clasificacion', d => { try { pub = JSON.parse(d?.json || '{}')[cual] || {}; } catch { pub = {}; } a = true; sale(); }, no);
      const q = uid ? uno(`${cual}/${uid}`, d => { mio = d; b = true; sale(); }, no) : () => {};
      return () => { p(); q(); };
    }
    const PRIVADAS = ['pagos', 'entregas', 'canjes', 'confirmados', 'galeria', 'avisos'];

    async function guardaCorredor(d) {
      // Reserva cada dorsal en una transacción: dos personas nunca reciben el mismo en una distancia.
      const yoDoc = F.doc(base, 'corredores', uid), clave = (id, n) => F.doc(base, 'dorsales', `${id}_${n}`);
      const puestos = await F.runTransaction(base, async t => {
        const antes = (await t.get(yoDoc)).data()?.carreras || {}, n = structuredClone(d), nuevas = [], fuera = [];
        for (const id of RETOS) {
          const m = n.carreras?.[id];
          if (antes[id] && !m) fuera.push(clave(id, antes[id].dorsal));
          if (antes[id] && m) m.dorsal = antes[id].dorsal;
          if (!antes[id] && m) {
            let k = m.dorsal, vueltas = 0;
            while ((await t.get(clave(id, k))).exists()) {
              if (++vueltas > 200) throw new Error('No se encontró un dorsal libre.');
              k = vueltas < 40 ? k % 999 + 1 : 1000 + Math.floor(Math.random() * 9000);
            }
            m.dorsal = k; nuevas.push(clave(id, k));
          }
        }
        for (const c of nuevas) t.set(c, { uid });
        for (const c of fuera) t.delete(c);
        t.set(yoDoc, n);
        return n.carreras || {};
      });
      for (const id in puestos) if (d.carreras?.[id]) d.carreras[id].dorsal = puestos[id].dorsal;
    }

    const db = {
      doc: ruta => ({
        async get() { try { const s = await F.getDoc(F.doc(base, ruta)); return foto(s.id, s.data()); } catch (e) { throw error(e); } },
        async set(d) {
          try {
            if (ruta === 'corredores/' + uid) return await guardaCorredor(d);
            if (ruta === 'ajustes/pago') {
              const { trans, ...pub } = d, l = F.writeBatch(base);
              l.set(F.doc(base, 'ajustes', 'pago'), pub); l.set(F.doc(base, 'cobro', 'pago'), { trans: trans || '' });
              return await l.commit();
            }
            await F.setDoc(F.doc(base, ruta), d);
          } catch (e) { throw error(e); }
        },
        async delete() { try { await F.deleteDoc(F.doc(base, ruta)); } catch (e) { throw error(e); } },
        onSnapshot(si, no) {
          if (ruta !== 'ajustes/pago') return uno(ruta, d => si(foto(ruta, d)), no);
          // La cuenta bancaria se guarda aparte y solo se muestra a quien entró con su cuenta.
          let p, c, a = false, b = !uid;
          const sale = () => { if (a && b) si(foto('pago', { ...(p || {}), trans: uid ? c?.trans || '' : 'Entra con tu cuenta para ver los datos de transferencia.' })); };
          const x = uno(ruta, d => { p = d; a = true; sale(); }, no), y = uid ? uno('cobro/pago', d => { c = d; b = true; sale(); }, no) : () => {};
          return () => { x(); y(); };
        }
      }),
      collection: col => ({
        onSnapshot(si, no) {
          if (admin) return todos(col, m => { if (col in sync) { sync[col] = m; publica(); } si(lista(m)); }, no);
          if (col === 'muro') return todos(col, m => si(lista(m)), no);   // fotos ya aprobadas
          if (!PRIVADAS.includes(col)) return mezcla(col, si, no);
          if (!uid) { queueMicrotask(() => si(lista({}))); return () => {}; }
          return uno(`${col}/${uid}`, d => si(lista(d ? { [uid]: d } : {})), no);
        }
      })
    };
    return {
      db,
      user: { id: async () => uid, canEdit: async () => admin, can: async () => true },
      downloads: {
        async save({ filename, data }) {
          const u = URL.createObjectURL(data instanceof Blob ? data : new Blob([data])), a = Object.assign(document.createElement('a'), { href: u, download: filename });
          document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 60000); return { status: 'saved' };
        }
      }
    };
  })();
  inicio.catch(e => console.error('Firebase:', e));
  window.claude = { use: n => inicio.then(s => s[n] ?? null) };

  // ---------- borrador: lo escrito no se pierde al entrar con la cuenta
  function guardaBorrador() { try { sessionStorage.setItem('km0', JSON.stringify(Object.fromEntries(BORRADOR.map(i => [i, $(i)?.value || ''])))); } catch {} }
  addEventListener('DOMContentLoaded', () => { try {
    const b = JSON.parse(sessionStorage.getItem('km0') || 'null'); sessionStorage.removeItem('km0');
    if (b) for (const i of BORRADOR) if (b[i] && $(i)) { $(i).value = b[i]; $(i).dispatchEvent(new Event('input', { bubbles: true })); }
  } catch {} });

  // ---------- entrar y salir
  const DICE = {
    'auth/invalid-credential': 'El correo o la contraseña no coinciden.', 'auth/wrong-password': 'El correo o la contraseña no coinciden.', 'auth/user-not-found': 'El correo o la contraseña no coinciden.',
    'auth/email-already-in-use': 'Ese correo ya tiene cuenta. Pulsa Entrar.', 'auth/weak-password': 'Usa una contraseña de al menos 8 caracteres.', 'auth/password-does-not-meet-requirements': 'Usa una contraseña más larga, con letras y números.',
    'auth/invalid-email': 'Revisa el correo.', 'auth/too-many-requests': 'Demasiados intentos. Espera unos minutos.', 'auth/popup-blocked': 'Tu navegador bloqueó la ventana de Google. Permítela o usa tu correo.',
    'auth/unauthorized-domain': 'Falta autorizar este dominio en Firebase.', 'auth/operation-not-allowed': 'Falta activar esta forma de entrar en Firebase.', 'auth/network-request-failed': 'Revisa tu conexión a internet.'
  };
  function cuenta(U, auth, yo) {
    const caja = $('acceso'); if (!caja) return; caja.hidden = false;
    if (yo) {
      const p = document.createElement('p'), b = Object.assign(document.createElement('button'), { type: 'button', className: 'btn alt', textContent: 'Salir' });
      p.append('Entraste como ', Object.assign(document.createElement('b'), { textContent: yo.email || yo.displayName || 'corredor' }));
      b.onclick = () => U.signOut(auth); caja.className = 'cuenta dentro'; caja.replaceChildren(p, b); return;
    }
    const enApp = /FBAN|FBAV|Instagram|Line\/|; wv\)/i.test(navigator.userAgent);
    caja.innerHTML = `<h3>Entra para inscribirte</h3><button type="button" class="btn" id="cGoogle">Entrar con Google</button>
<p id="cApp" hidden>Para entrar con Google, abre esta página en Chrome o Safari. Aquí puedes usar tu correo.</p>
<form id="fCuenta"><label>Correo<input id="cMail" type="email" autocomplete="email" required maxlength="120"></label><label>Contraseña<input id="cClave" type="password" autocomplete="current-password" required minlength="8" maxlength="100"></label>
<div class="acts"><button class="btn" id="cEntrar">Entrar</button><button type="button" class="btn alt" id="cNueva">Crear cuenta</button></div><button type="button" class="enlace" id="cOlvido">Olvidé mi contraseña</button></form><p class="msg" id="cMsg" role="status"></p>`;
    if (enApp) { $('cGoogle').hidden = true; $('cApp').hidden = false; }
    const di = (t, mal) => { $('cMsg').textContent = t; $('cMsg').classList.toggle('bad', !!mal); };
    const intenta = async f => { di('Un momento…'); try { await f(); } catch (e) { if (/popup-closed|cancelled-popup/.test(e?.code || '')) di(''); else { console.error(e); di(DICE[e?.code] || 'No se pudo entrar. Inténtalo de nuevo.', true); } } };
    const datos = () => $('fCuenta').reportValidity() ? [$('cMail').value.trim(), $('cClave').value] : null;
    $('cGoogle').onclick = () => intenta(() => U.signInWithPopup(auth, new U.GoogleAuthProvider()));
    $('fCuenta').onsubmit = e => { e.preventDefault(); const d = datos(); if (d) intenta(() => U.signInWithEmailAndPassword(auth, ...d)); };
    $('cNueva').onclick = () => { const d = datos(); if (d) intenta(() => U.createUserWithEmailAndPassword(auth, ...d)); };
    $('cOlvido').onclick = () => { const m = $('cMail'); if (!m.value || !m.checkValidity()) return di('Escribe tu correo arriba y vuelve a pulsar.', true); intenta(async () => { await U.sendPasswordResetEmail(auth, m.value.trim()); di('Si ese correo tiene cuenta, te llegará un mensaje para cambiar la contraseña.'); }); };
  }
})();
