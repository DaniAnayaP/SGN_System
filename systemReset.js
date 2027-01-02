// ---------------------------------------------------------------------------
// Reinicio del sistema: deja la base como si nunca se hubiera usado (sin clientes, sin usuarios de clientes, sin capturas ni historiales)
// y conserva la configuración (Árbol Maestro, giros, planes, equipo SaaS, catálogos). Sirve para empezar de cero la creación de clientes.
//
// Todo está en TABLES: cada tabla de la base DEBE estar clasificada aquí. Si aparece una tabla nueva sin clasificar, el reinicio se niega a
// correr (preview().ok = false) hasta que se decida si se borra o se conserva: así una tabla futura nunca se borra ni se salta por descuido.
//
// Este módulo no sabe nada de permisos ni de rutas: solo da el respaldo, la vista previa y el borrado. Quién puede pedirlo y con qué
// confirmaciones lo decide server.js (solo admin_saas, respaldo reciente, frase escrita y la variable ALLOW_SYSTEM_RESET).
// ---------------------------------------------------------------------------
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const Database = require('better-sqlite3');

const WIPE = 'wipe'; // se borran todas las filas
const KEEP = 'keep'; // no se toca
const PARTIAL = 'partial'; // se borran solo las filas que cumplen `where`

// Los niveles del "Árbol por Nivel" que pertenecen a un cliente; giro y plan son configuración del lado SaaS y se conservan.
const CLIENT_LEVELS_WHERE = "level IN ('cliente','admin','perfil','usuario')";

const TABLES = {
    // Clientes y su contrato
    clients: { action: WIPE, group: 'clients' },
    client_changes: { action: WIPE, group: 'clients' },
    client_modules: { action: WIPE, group: 'clients' },
    client_permission_grants: { action: WIPE, group: 'clients' },
    client_button_defaults: { action: WIPE, group: 'clients' },
    client_button_rules: { action: WIPE, group: 'clients' }, // Configuración de botones de la compañía (Detalle 4, 2026-12-15): las reglas de cada botón (cómo arranca, para quién, candado…)
    client_permission_change_log: { action: WIPE, group: 'clients' },
    anexo_changes: { action: WIPE, group: 'clients' },
    // Usuarios de los clientes (los del equipo SaaS, sin client_id, se conservan) y sus permisos
    users: { action: PARTIAL, group: 'clientUsers', where: 'client_id IS NOT NULL' },
    user_grants: { action: WIPE, group: 'clientUsers' },
    user_grant_exclusions: { action: WIPE, group: 'clientUsers' }, // lo que se le quita a una persona de lo que le da su puesto (cuelga de users: debe irse con ellos)
    user_grant_change_log: { action: WIPE, group: 'clientUsers' },
    user_profiles: { action: WIPE, group: 'clientUsers' },
    profiles: { action: WIPE, group: 'clientUsers' },
    profile_grants: { action: WIPE, group: 'clientUsers' },
    // Organización de cada cliente
    cost_centers: { action: WIPE, group: 'organization' },
    client_sites: { action: WIPE, group: 'organization' },
    client_site_aliases: { action: WIPE, group: 'organization' }, // la Relación de Sitios (abreviaturas de los reportes de cada cliente, 2026-12-08)
    client_cost_center_aliases: { action: WIPE, group: 'organization' }, // la Relación de Centros de costos (abreviaturas de los reportes de cada cliente, 2026-12-09)
    // Punto Venta: los tickets cargados y sus renglones son datos de captura del cliente
    pos_sales: { action: WIPE, group: 'captures' },
    pos_sale_lines: { action: WIPE, group: 'captures' },
    manual_registry_loads: { action: WIPE, group: 'captures' },
    manual_registry_rows: { action: WIPE, group: 'captures' },
    manual_registry_values: { action: WIPE, group: 'captures' },
    manual_flex_rows: { action: WIPE, group: 'captures' },
    manual_flex_values: { action: WIPE, group: 'captures' },
    manual_flex_packed: { action: WIPE, group: 'captures' },
    manual_flex_blocks: { action: WIPE, group: 'captures' },
    manual_flex_fills: { action: WIPE, group: 'captures' },
    manual_registry_defs: { action: WIPE, group: 'captures' },
    manual_registry_obsolete: { action: WIPE, group: 'captures' },
    manual_registry_layouts: { action: WIPE, group: 'captures' },
    registry_site_clip: { action: WIPE, group: 'captures' }, // la columna de Sitio (y de Centro de costos) de cada registro Centralizado (R2, 2026-12-11)
    manual_registry_formats: { action: WIPE, group: 'captures' },
    manual_registry_colors: { action: WIPE, group: 'captures' }, // el color de celda, renglón y columna de Registros Información (Registros pieza 3, 2026-12-10)
    manual_registry_color_legend: { action: WIPE, group: 'captures' }, // lo que significa cada color y la paleta propia de cada persona
    manual_registry_color_rules: { action: WIPE, group: 'captures' }, // las reglas de color automático de Registros Información (2026-12-10)
    manual_registry_presets: { action: WIPE, group: 'captures' }, // la personalización de descarga del registro (Mi personalización de Descarga, 2026-11-28)
    download_presets: { action: WIPE, group: 'clientSettings' }, // las personalizaciones de descarga de cada persona (Excel, CSV, PDF)
    manual_registry_migrations: { action: WIPE, group: 'captures' },
    manual_analyses: { action: WIPE, group: 'captures' },
    manual_analysis_extractions: { action: WIPE, group: 'captures' },
    manual_analysis_rows: { action: WIPE, group: 'captures' },
    manual_analysis_lists: { action: WIPE, group: 'captures' }, // Análisis con llave propia: la lista de códigos que cargó la persona
    manual_analysis_shares: { action: WIPE, group: 'captures' }, // con quién se comparte cada análisis Específico (cuelga de manual_analyses: se va con él; sin clasificar desde 2026-12-07)
    manual_registry_shares: { action: WIPE, group: 'captures' }, // con quién se comparte cada registro Específico (R1, 2026-12-11; estaba sin clasificar y el Reinicio se negaba a correr)
    shared_seen: { action: WIPE, group: 'captures' }, // «Compartidos»: qué abrió ya cada persona de lo que le compartieron (cuelga de users; 2026-12-11, estaba sin clasificar)
    share_access_events: { action: WIPE, group: 'captures' }, // Matriz de accesos: el historial de altas y bajas de «Compartir» de cada registro y análisis Específico (cuelga de clients; 2026-12-11)
    analysis_comments: { action: WIPE, group: 'captures' },
    analysis_comment_versions: { action: WIPE, group: 'captures' },
    analysis_selections: { action: WIPE, group: 'captures' }, // Análisis › columna «Selección»: la opción elegida de cada renglón
    analysis_selection_versions: { action: WIPE, group: 'captures' }, // y la copia de cada versión extraída
    job_positions: { action: WIPE, group: 'organization' },
    job_position_grants: { action: WIPE, group: 'organization' },
    job_position_alt_supervisors: { action: WIPE, group: 'organization' },
    hr_workers: { action: WIPE, group: 'organization' },
    hr_status_catalog: { action: WIPE, group: 'organization' },
    // Lo que los clientes capturaron
    fleet_units: { action: WIPE, group: 'captures' },
    fuel_loading_records: { action: WIPE, group: 'captures' },
    fuel_records: { action: WIPE, group: 'captures' },
    freight_quotes: { action: WIPE, group: 'captures' },
    transfers: { action: WIPE, group: 'captures' },
    sku_items: { action: WIPE, group: 'captures' },
    sku_enablements: { action: WIPE, group: 'captures' },
    expansion_requests: { action: WIPE, group: 'captures' }, // TI › Configuración Compañía › Expansiones: lo que el cliente pide ampliar de su contrato
    expansion_request_events: { action: WIPE, group: 'captures' },
    // Mis clientes · app del cliente final (Daniel, 2026-12-10): los ajustes y el QR de cada negocio, sus servicios y equipo, sus clientes finales con sus aparatos y las citas. Todo es de un cliente: se va con él.
    ec_settings: { action: WIPE, group: 'captures' },
    ec_services: { action: WIPE, group: 'captures' },
    ec_staff: { action: WIPE, group: 'captures' },
    ec_customers: { action: WIPE, group: 'captures' },
    ec_sessions: { action: WIPE, group: 'captures' },
    ec_appointments: { action: WIPE, group: 'captures' },
    ec_appointment_photos: { action: WIPE, group: 'captures' }, // las fotos de antes y después de cada cita (Atender la cita, 2026-12-11)
    ec_actions: { action: WIPE, group: 'captures' }, // las claves de las acciones de la App del equipo (para no repetir un reintento)
    // Cobro, pieza 3 (2026-12-13): la membresía del cliente final. Precio y días de prueba de cada negocio, la prueba y lo pagado de cada cliente final y los pagos que el negocio registró: son de los clientes (y de sus clientes finales): se van con ellos.
    // El modo («Cobra SGN» / «Cobra el negocio») y el porcentaje de SGN viven en saas_price_settings (KEEP).
    ec_membership_settings: { action: WIPE, group: 'captures' },
    ec_memberships: { action: WIPE, group: 'captures' },
    ec_membership_payments: { action: WIPE, group: 'captures' },
    // Mi cartera de servicios (2026-12-11, pieza 1): la cuenta única de persona (con su foto y su personalización), sus aparatos con sesión y sus vínculos con los negocios. Se van junto con los clientes finales a los que están ligados
    ec_persons: { action: WIPE, group: 'captures' },
    ec_person_sessions: { action: WIPE, group: 'captures' },
    ec_person_session_replaced: { action: WIPE, group: 'captures' },
    ec_person_links: { action: WIPE, group: 'captures' },
    ec_person_classes: { action: WIPE, group: 'captures' },      // «Mis aliados» (Daniel, 2026-12-16): las clasificaciones propias que cada persona le pone a sus negocios (nombre y color); se van con la cuenta
    ec_person_pin_resets: { action: WIPE, group: 'captures' },   // PIN perdido (Pulido de Mi cartera, 2026-12-12): los restablecimientos que hizo soporte (solo el hash del PIN temporal, que se borra al usarse o vencer); son de las personas
    ec_person_icon: { action: WIPE, group: 'captures' },         // el ícono propio de la pantalla de inicio (Daniel, 2026-12-12): la imagen que eligió la persona y su enlace público; se va con la cuenta
    ec_person_about: { action: WIPE, group: 'captures' },        // Mi perfil › Sobre mí (Daniel, 2026-12-20): fecha de nacimiento, etapa de vida, ocupación, ciudad, gustos y el interruptor de recomendaciones; son de la persona y se van con su cuenta
    ec_person_photos: { action: WIPE, group: 'captures' },       // Mis fotos guardadas (Daniel, 2026-12-14): las fotos y avatares que la persona usó antes; se van con la cuenta
    ec_person_push: { action: WIPE, group: 'captures' },         // Notificaciones del teléfono (Daniel, 2026-12-14): los aparatos de la persona con avisos activos (la suscripción que da el teléfono); se van con la cuenta
    ec_person_push_sent: { action: WIPE, group: 'captures' },    // lo que ya se le mandó al teléfono (para no repetir avisos); se va con la cuenta
    ec_person_tickets: { action: WIPE, group: 'captures' },      // Pedir soporte (Daniel, 2026-12-14): lo que la persona le pidió a soporte de SGN (qué pasó, dónde, su estado); se va con la cuenta
    ec_person_ticket_msgs: { action: WIPE, group: 'captures' },  // lo que se dijeron soporte y la persona en cada solicitud
    ec_person_ticket_files: { action: WIPE, group: 'captures' }, // las capturas que la persona agregó a una solicitud (JPEG sin datos de cámara)
    ec_person_events: { action: WIPE, group: 'captures' },       // Actividad (Daniel, 2026-12-14): el rastro de los cambios de su cuenta (PIN, sesiones, foto, ícono) y de los negocios que quitó; se va con la cuenta
    ec_person_priority_marks: { action: WIPE, group: 'captures' }, // Inicio de Umbral (Daniel, 2026-12-22): lo que la persona eligió con el «⋮» (qué tan importante es cada renglón); se va con la cuenta
    ec_person_urgent_push: { action: WIPE, group: 'captures' }, // Avisos al teléfono solo para lo Urgente (Daniel, 2026-12-22): qué avisos ya se mandaron cada día (sin textos ni cifras); se van con la cuenta
    ec_person_priority_rules: { action: WIPE, group: 'captures' }, // Qué es urgente para mí (Daniel, 2026-12-22): las tres reglas que la persona ajusta en Mi perfil (qué cuenta como Urgente en su Inicio); se van con la cuenta
    ec_person_activity_prefs: { action: WIPE, group: 'captures' }, // Actividad recurrente (Daniel, 2026-12-22): la regla de cada persona (cuántas veces cuenta como recurrente y qué tipos ve una sola vez); se va con la cuenta
    ec_person_soon_notify: { action: WIPE, group: 'captures' },     // «Avísame cuando esté» de Próximamente (Daniel, 2026-12-22): qué servicio que aún no abre pidió cada persona; se va con la cuenta
    ec_person_biz_sessions: { action: WIPE, group: 'captures' }, // las huellas de las sesiones de negocio que acuñó /mi, para cerrarlas al quitar un servicio o restablecer el PIN
    // Mi cartera de servicios (2026-12-11, pieza 2): Finanzas personales «Solo yo». Son datos de la PERSONA (movimientos, fotos de tickets, topes y metas); se van junto con la cuenta de persona.
    // El interruptor global «Finanzas personales para clientes» vive en system_state (KEEP): un reinicio no lo prende ni lo apaga.
    ec_fin_state: { action: WIPE, group: 'captures' },
    ec_fin_books: { action: WIPE, group: 'captures' },
    ec_fin_cards: { action: WIPE, group: 'captures' },
    ec_fin_proj_cfg: { action: WIPE, group: 'captures' },
    ec_fin_proj_items: { action: WIPE, group: 'captures' },
    ec_fin_proj_marks: { action: WIPE, group: 'captures' },
    ec_fin_proj_valid: { action: WIPE, group: 'captures' },
    ec_fin_proj_ready: { action: WIPE, group: 'captures' },
    ec_fin_tandas: { action: WIPE, group: 'captures' },
    ec_fin_tanda_events: { action: WIPE, group: 'captures' },
    ec_fin_card_totals: { action: WIPE, group: 'captures' },
    ec_fin_stock: { action: WIPE, group: 'captures' },
    ec_fin_movements: { action: WIPE, group: 'captures' },
    ec_fin_receipts: { action: WIPE, group: 'captures' },
    ec_fin_budgets: { action: WIPE, group: 'captures' },
    ec_fin_goals: { action: WIPE, group: 'captures' },
    ec_fin_items: { action: WIPE, group: 'captures' },
    ec_fin_item_events: { action: WIPE, group: 'captures' },
    ec_fin_wants: { action: WIPE, group: 'captures' },
    ec_fin_buys: { action: WIPE, group: 'captures' },
    ec_fin_buy_files: { action: WIPE, group: 'captures' },
    ec_fin_buy_todo: { action: WIPE, group: 'captures' },
    ec_fin_super: { action: WIPE, group: 'captures' }, // «Mi súper»: el menú, la lista y los precios de la persona
    // Oportunidades · Invertir (2026-12-12, pieza 1): el perfil de inversionista y los intereses «Me interesa» son datos de la PERSONA y se van con su cuenta. Las ofertas son del catálogo de SGN (como los textos legales): se quedan.
    // El interruptor global «Oportunidades para clientes» vive en system_state (KEEP): un reinicio no lo prende ni lo apaga.
    ec_opp_profiles: { action: WIPE, group: 'captures' },
    ec_opp_interests: { action: WIPE, group: 'captures' },
    // Facturas para personas (2026-12-12, pieza 1): las razones sociales, los gastos, los archivos (XML/PDF) y la bitácora son datos de la PERSONA y se van con su cuenta. El interruptor global y los topes viven en system_state (KEEP).
    ec_inv_state: { action: WIPE, group: 'captures' },
    ec_inv_entities: { action: WIPE, group: 'captures' },
    ec_inv_expenses: { action: WIPE, group: 'captures' },
    ec_inv_files: { action: WIPE, group: 'captures' },
    ec_inv_events: { action: WIPE, group: 'captures' },
    // Facturas, REGISTRO de la constancia de situación fiscal (2026-12-22): las versiones (todos sus datos y su archivo, CIFRADOS) y el archivo que espera su guardado son datos de la PERSONA: se van con su cuenta.
    ec_inv_csf_versions: { action: WIPE, group: 'captures' },
    ec_inv_csf_pending: { action: WIPE, group: 'captures' },
    // Facturas, pieza 2 (reglas, plazos y avisos): son datos de la PERSONA (reglas de razón social, plazos, avisos con su «visto», preferencias e historial de cambios) y se van con su cuenta.
    ec_inv_rules: { action: WIPE, group: 'captures' },
    ec_inv_merchants: { action: WIPE, group: 'captures' }, // Negocios de Facturas (cómo pedir su factura)
    ec_inv_projects: { action: WIPE, group: 'captures' }, // Proyectos de Facturas (2026-12-22)
    ec_inv_trips: { action: WIPE, group: 'captures' }, // Viajes de Facturas (2026-12-22)
    ec_inv_windows: { action: WIPE, group: 'captures' },
    ec_inv_alerts: { action: WIPE, group: 'captures' },
    ec_inv_prefs: { action: WIPE, group: 'captures' },
    ec_inv_log: { action: WIPE, group: 'captures' },
    // Facturas, pieza 3 (pedir la factura por correo): el consentimiento por razón social, las solicitudes (con los correos CIFRADOS) y la cola/registro de envíos son datos de la PERSONA: un reinicio los borra con todo lo demás de Facturas.
    // Los interruptores (global y del servicio) y los topes del correo viven en system_state (KEEP): un reinicio no los prende ni los apaga.
    ec_inv_mail_consent: { action: WIPE, group: 'captures' },
    ec_inv_mail_req: { action: WIPE, group: 'captures' },
    ec_inv_mail_out: { action: WIPE, group: 'captures' },
    ec_inv_wa_consent: { action: WIPE, group: 'captures' },
    ec_inv_wa_req: { action: WIPE, group: 'captures' },
    ec_inv_wa_out: { action: WIPE, group: 'captures' },
    ec_inv_team_cfg: { action: WIPE, group: 'captures' },
    ec_inv_team_members: { action: WIPE, group: 'captures' },
    ec_inv_team_nudges: { action: WIPE, group: 'captures' },
    ec_inv_qr_cfg: { action: WIPE, group: 'captures' }, // pieza 4 (comercios con SGN): si cada comercio activó «Facturar por QR»
    ec_inv_qr_requests: { action: WIPE, group: 'captures' }, // las solicitudes de factura por el QR de un ticket
    ec_inv_qr_files: { action: WIPE, group: 'captures' }, // lo que entregó cada comercio (XML y PDF)
    ec_inv_directory: { action: WIPE, group: 'captures' }, // el directorio compartido de comercios (solo datos públicos del comercio)
    ec_inv_portal_guides: { action: WIPE, group: 'captures' }, // pieza 7 (portales guiados): la guía de cada comercio del directorio (pasos y datos que pide su portal; texto público de SGN)
    ec_inv_portal_reports: { action: WIPE, group: 'captures' }, // «algo no coincide»: quién avisó de qué guía (solo persona, comercio y tipo)
    // UMBRAL · «Probar mes de prueba» y «Contratar» (Daniel, 2026-12-15): el precio, los días de prueba y el «cómo se paga» de cada servicio los captura el equipo de SGN (CONFIGURACIÓN: se conserva); lo que hizo cada persona
    // (cuándo empezó su prueba, su solicitud de contratar y hasta qué fecha quedó contratada) son CAPTURAS de la persona: se van con su cuenta.
    umbral_service_settings: { action: KEEP, group: 'saasTeam' },
    umbral_service_access: { action: WIPE, group: 'captures' },
    umbral_invite_codes: { action: WIPE, group: 'captures' },     // «Invitar a un amigo»: el enlace de cada persona
    umbral_invite_cards: { action: WIPE, group: 'captures' },     // la tarjeta-regalo de cada envío (mensaje, imagen y foto opcional)
    umbral_invites: { action: WIPE, group: 'captures' },          // quién llegó con el enlace de quién
    umbral_gifts: { action: WIPE, group: 'captures' },            // los meses gratis ganados y usados
    umbral_payment_account: { action: KEEP, group: 'saasTeam' },   // la cuenta de depósito que captura el equipo (como la configuración de cada servicio)
    umbral_payment_proofs: { action: WIPE, group: 'captures' },    // los comprobantes de pago de las personas
    umbral_prospects: { action: WIPE, group: 'captures' },         // los prospectos de SGN (quién pidió que lo contacten, probó o pidió contratar) con su permiso y su seguimiento
    umbral_prospect_events: { action: WIPE, group: 'captures' },   // el historial de cada prospecto
    umbral_special_dates: { action: KEEP, group: 'saasTeam' },     // las fechas especiales que SGN pone para toda la plataforma (configuración de SGN, no de una persona ni de un negocio)
    umbral_phrases: { action: KEEP, group: 'saasTeam' },           // las frases del día que SGN programa para Novedades (configuración de SGN, no de una persona ni de un negocio)
    umbral_news: { action: KEEP, group: 'saasTeam' },              // las noticias que SGN escribe para Novedades (configuración de SGN, no de una persona ni de un negocio)
    dev_registry_marks: { action: KEEP, group: 'saasTeam' },       // las marcas del Registro del sistema acceso por acceso (Accesos del sistema): apuntes internos de SGN sobre el árbol de accesos, no de una persona ni de un negocio
    dev_registry_rules: { action: KEEP, group: 'saasTeam' },       // las «reglas que se quedaron» del Registro del sistema: configuración interna de SGN
    dev_registry_rule_links: { action: KEEP, group: 'saasTeam' },  // a qué accesos se pega cada regla del Registro del sistema: configuración interna de SGN
    dev_registry_notes: { action: KEEP, group: 'saasTeam' },       // los comentarios y el acuerdo final del Registro del sistema (lo que SGN recomienda, lo que responde Daniel): configuración interna de SGN, solo se agrega
    dev_registry_modules: { action: KEEP, group: 'saasTeam' },     // el Registro del sistema que lleva SGN (la matriz de todo lo construido y lo que falta, con su avance): configuración interna de SGN, nunca se borra
    lib_shares: { action: WIPE, group: 'captures' },              // «Mi biblioteca» (2026-12-24): las invitaciones para ver lo compartido
    lib_reports: { action: WIPE, group: 'captures' },             // «Análisis»: los reportes de cada persona
    lib_copies: { action: WIPE, group: 'captures' },              // «Mi biblioteca»: las copias guardadas de lo compartido
    mkt_items: { action: WIPE, group: 'captures' },               // Mercadito, pieza 2: las publicaciones de cada persona (con su foto)
    mkt_settings: { action: KEEP, group: 'saasTeam' },             // Mercadito (Daniel, 2026-12-22, pieza 1): los ajustes que SGN define para el servicio (tope de «muchas cosas», repeticiones, vigencia y artículos no permitidos); configuración de SGN, nunca se borra
    umbral_soon_texts: { action: KEEP, group: 'saasTeam' },        // «Servicios próximos» (Daniel, 2026-12-22): los textos de «Qué es» que SGN escribe de cada servicio que aún no abre; configuración de SGN, nunca se borra
    system_updates: { action: KEEP, group: 'saasTeam' },           // la bitácora de actualizaciones del sistema que lleva SGN (cuándo se autorizó cada cambio, qué cambió y para qué sirve): configuración de SGN, nunca se borra
    umbral_tips: { action: KEEP, group: 'saasTeam' },              // los consejos que SGN escribe para el servicio Consejos de la App 2 (configuración de SGN, no de una persona ni de un negocio); el interruptor y el aviso viven en system_state (KEEP)
    // Material de apoyo › Evaluación de 15 preguntas (2026-12-23): las fichas, sus preguntas y el interruptor son configuración de SGN (el Reinicio los conserva); lo que cada PERSONA debe, intentó y quedó dispensada es de ella y se va (el historial de la tabla de fichas va en saas_table_changes).
    eval_settings: { action: KEEP, group: 'saasTeam' },
    eval_sheets: { action: KEEP, group: 'saasTeam' },
    eval_questions: { action: KEEP, group: 'saasTeam' },
    eval_requirements: { action: WIPE, group: 'captures' },
    eval_attempts: { action: WIPE, group: 'captures' },
    eval_history: { action: WIPE, group: 'history' },
    umbral_fr_authors: { action: KEEP, group: 'saasTeam' },        // Frases (2026-12-22): los autores del catálogo de frases, poemas y poesía (configuración de SGN, no de una persona ni de un negocio)
    umbral_fr_entries: { action: KEEP, group: 'saasTeam' },        // Frases: cada texto del catálogo con su estado legal (configuración de SGN)
    umbral_fr_tags: { action: KEEP, group: 'saasTeam' },           // Frases: los temas y las ocasiones de cada texto del catálogo
    umbral_festive_off: { action: KEEP, group: 'saasTeam' },       // las festivas de fábrica que SGN apagó
    umbral_phrase_off: { action: KEEP, group: 'saasTeam' },        // las frases de fábrica que SGN apagó (Novedades › Frases)
    umbral_ally_plan_perms: { action: KEEP, group: 'saasTeam' },   // lo que SGN permite a cada plan en las fechas de sus aliados (configuración de SGN; las fechas de un negocio que ya no existe se borran solas)
    umbral_person_dates: { action: WIPE, group: 'captures' },      // las fechas especiales que cada persona se puso a sí misma (App 2)
    umbral_person_date_prefs: { action: WIPE, group: 'captures' }, // su interruptor «Fechas festivas automáticas»
    umbral_date_reminders: { action: WIPE, group: 'captures' },    // sus «Recordarme» de «Ver celebración»
    user_special_dates: { action: PARTIAL, group: 'clientUsers', where: 'user_id NOT IN (SELECT id FROM users WHERE client_id IS NULL)' },      // «Mis fechas» de quien usa el sistema: se van las de las cuentas de negocios; las del equipo SaaS (que se conserva) se quedan
    user_special_date_prefs: { action: PARTIAL, group: 'clientUsers', where: 'user_id NOT IN (SELECT id FROM users WHERE client_id IS NULL)' }, // su interruptor «Fechas festivas automáticas», con el mismo criterio
    user_special_date_actions: { action: PARTIAL, group: 'clientUsers', where: 'user_id NOT IN (SELECT id FROM users WHERE client_id IS NULL)' }, // las claves de reintento de la App sin internet, con el mismo criterio
    celebration_client_settings: { action: WIPE, group: 'clients' },   // Fechas celebres como estilo (2026-12-21): lo que decide el administrador de CADA negocio (estilos, fechas apagadas, frase del día, marca); se va con su compañía
    celebration_user_prefs: { action: PARTIAL, group: 'clientUsers', where: 'user_id NOT IN (SELECT id FROM users WHERE client_id IS NULL)' },     // su interruptor «Frase del día en Inicio» (las del equipo SaaS, que se conserva, se quedan)
    celebration_phrase_hidden: { action: PARTIAL, group: 'clientUsers', where: 'user_id NOT IN (SELECT id FROM users WHERE client_id IS NULL)' },  // su «Ocultar hoy» de la frase, con el mismo criterio
    ec_opp_offers: { action: KEEP, group: 'saasTeam' }, // las ofertas de inversión que SGN publica: valen para todos y no son de ninguna compañía (sin intereses, vuelven a cupo 0)
    // Oportunidades · Adelanto de quincena (2026-12-12, pieza 2): los trabajadores dados de alta, las quincenas confirmadas, los adelantos y la autorización por escrito de cada descuento son datos de cada compañía y de su gente: se van con ellos.
    // Los ajustes globales (interruptor, tope, costo y mínimo) viven en system_state (KEEP): un reinicio no los cambia.
    ec_adv_workers: { action: WIPE, group: 'captures' },
    ec_adv_confirmations: { action: WIPE, group: 'captures' },
    ec_adv_requests: { action: WIPE, group: 'captures' },
    ec_adv_acceptances: { action: WIPE, group: 'captures' },
    // Oportunidades · Préstamos con un prestamista aliado (2026-12-12, pieza 3): las solicitudes, los préstamos, los pagos, el historial y la marca del nivel son datos de la PERSONA y se van con su cuenta. Los aliados son del catálogo de SGN: se quedan.
    // Los ajustes globales (interruptor, 5 niveles, cuota máxima y meses mínimos) viven en system_state (KEEP): un reinicio no los cambia.
    ec_loan_people: { action: WIPE, group: 'captures' },
    ec_loan_requests: { action: WIPE, group: 'captures' },
    ec_loan_payments: { action: WIPE, group: 'captures' },
    ec_loan_events: { action: WIPE, group: 'captures' },
    ec_loan_allies: { action: KEEP, group: 'saasTeam' }, // los prestamistas aliados que SGN da de alta: valen para todos y no son de ninguna compañía
    // Mi cartera · Aprender (2026-12-12, pieza 3): los videos y guías (solo enlaces) de cada negocio y el «ya lo vi» de cada persona son datos de los clientes y de las personas: se van con ellos. El interruptor global y el tope viven en system_state (KEEP).
    ec_learn_videos: { action: WIPE, group: 'captures' },
    ec_learn_seen: { action: WIPE, group: 'captures' },
    // Mi cartera · Ofertas de mis aliados (2026-12-15): las ofertas de cada negocio y el «ya la vi» de cada persona son datos de los clientes y de las personas: se van con ellos (no hay interruptor global: no queda nada que conservar).
    ec_offers: { action: WIPE, group: 'captures' },
    ec_offer_seen: { action: WIPE, group: 'captures' },
    ec_products: { action: WIPE, group: 'captures' },
    ec_product_photos: { action: WIPE, group: 'captures' },
    ec_orders: { action: WIPE, group: 'captures' },
    ec_order_lines: { action: WIPE, group: 'captures' },
    ec_store_settings: { action: WIPE, group: 'captures' },
    // Noticias de los negocios (2026-12-24): lo que cada negocio escribe para «Novedades» es dato de los clientes: se va con ellos.
    ec_biz_news: { action: WIPE, group: 'captures' },
    // Mi cartera · Verificación del celular (2026-12-12): qué celular verificó cada persona, los códigos pedidos (solo su HMAC, que se borra al usarse o vencer) y los envíos (solo la huella del celular, para los límites): son datos de las personas
    ec_verify_phones: { action: WIPE, group: 'captures' },
    ec_verify_codes: { action: WIPE, group: 'captures' },
    ec_verify_sends: { action: WIPE, group: 'captures' },
    // Mi cartera · Espacios compartidos (2026-12-12, pieza 4): los espacios, sus personas, invitaciones, gastos, partes de cada gasto, pagos, metas, aportes, historial, avisos y solicitudes de borrado son datos de las PERSONAS: se van con ellas.
    // El interruptor global y los topes (espacios por persona, personas por espacio) viven en system_state (KEEP): un reinicio no los cambia.
    ec_space_spaces: { action: WIPE, group: 'captures' },
    ec_space_members: { action: WIPE, group: 'captures' },
    ec_space_invites: { action: WIPE, group: 'captures' },
    ec_space_expenses: { action: WIPE, group: 'captures' },
    ec_space_parts: { action: WIPE, group: 'captures' },
    ec_space_payments: { action: WIPE, group: 'captures' },
    ec_space_goals: { action: WIPE, group: 'captures' },
    ec_space_wants: { action: WIPE, group: 'captures' },
    ec_space_pot: { action: WIPE, group: 'captures' },
    ec_space_contribs: { action: WIPE, group: 'captures' },
    ec_space_log: { action: WIPE, group: 'captures' },
    ec_space_notices: { action: WIPE, group: 'captures' },
    ec_space_erasures: { action: WIPE, group: 'captures' },
    // Mi cartera · Notas (2026-12-18, pieza 1): las categorías, las notas y sus casillas son datos de las PERSONAS: se van con ellas. El interruptor global y los topes viven en system_state (KEEP): un reinicio no los cambia.
    ec_note_cats: { action: WIPE, group: 'captures' },
    ec_notes: { action: WIPE, group: 'captures' },
    ec_note_items: { action: WIPE, group: 'captures' },
    // Consejos (2026-12-20): lo que cada PERSONA guardó, leyó o marcó «Me sirvió»; se va con ella. Los consejos mismos (umbral_tips) son de SGN y se quedan.
    ec_tip_saves: { action: WIPE, group: 'captures' },
    ec_tip_recent: { action: WIPE, group: 'captures' },
    ec_tip_useful: { action: WIPE, group: 'captures' },
    // Frases (2026-12-22): lo que cada PERSONA guardó; se va con ella. El catálogo (umbral_fr_*) es de SGN y se queda.
    ec_frase_saves: { action: WIPE, group: 'captures' },
    // Notas · compartir (2026-12-19): quién ve cada nota, los códigos de invitación, el historial de cambios, los avisos y los silencios; todo es de las PERSONAS y se va con ellas.
    ec_note_shares: { action: WIPE, group: 'captures' },
    ec_note_invites: { action: WIPE, group: 'captures' },
    ec_note_log: { action: WIPE, group: 'captures' },
    ec_note_notices: { action: WIPE, group: 'captures' },
    ec_note_mutes: { action: WIPE, group: 'captures' },
    // Mi cartera · Conecta (2026-12-19, pieza 1): las conversaciones persona ↔ negocio y sus mensajes (cifrados) son capturas de las PERSONAS: se van con ellas. El interruptor global vive en system_state (KEEP).
    ec_conn_threads: { action: WIPE, group: 'captures' },
    ec_conn_messages: { action: WIPE, group: 'captures' },
    // Mi cartera · Conecta (2026-12-21, piezas 2 y 3): los comunicados de los negocios (cifrados), quién los recibió y dio «Enterado», y cuánto dice el aviso del celular de cada conversación: capturas de las PERSONAS y de los negocios, se van con ellos. El tope mensual de comunicados vive en system_state (KEEP).
    ec_conn_announcements: { action: WIPE, group: 'captures' },
    ec_conn_ann_recipients: { action: WIPE, group: 'captures' },
    ec_conn_prefs: { action: WIPE, group: 'captures' },
    // Mi cartera · Conecta (2026-12-21, piezas 4 y 5, lote 2): los mensajes de los espacios (texto y resumen de tarjeta cifrados), hasta dónde leyó cada persona, cuánto dice el aviso de cada espacio y «Mostrar cuándo leí»; son capturas de las PERSONAS y se van con ellas
    ec_conn_space_messages: { action: WIPE, group: 'captures' },
    ec_conn_space_reads: { action: WIPE, group: 'captures' },
    ec_conn_space_prefs: { action: WIPE, group: 'captures' },
    ec_conn_person_prefs: { action: WIPE, group: 'captures' },
    // Conecta, lote 3 (2026-12-22): lo que ve solo la persona de cada conversación, los negocios que bloqueó, sus reportes para el equipo de Umbral y su estado («No molestar»)
    ec_conn_chat_prefs: { action: WIPE, group: 'captures' },
    ec_conn_blocks: { action: WIPE, group: 'captures' },
    ec_conn_reports: { action: WIPE, group: 'captures' },
    ec_conn_status: { action: WIPE, group: 'captures' },
    // Lote 4 (pieza 8, personas e invitaciones): las invitaciones, las conexiones entre dos personas y sus mensajes (cifrados) son capturas de las PERSONAS: se van con ellas. El interruptor del chat de personas vive en system_state (KEEP).
    ec_conn_invites: { action: WIPE, group: 'captures' },
    ec_conn_people: { action: WIPE, group: 'captures' },
    ec_conn_pmessages: { action: WIPE, group: 'captures' },
    // Resto del lote 2 (2026-12-23): los votos «Voy / No puedo» de las tarjetas de evento de los chats (solo persona, mensaje y respuesta; sin texto): son capturas de las PERSONAS y se van con ellas
    ec_conn_event_replies: { action: WIPE, group: 'captures' },
    // Lote 4 (pieza 9, «tu negocio desde la misma app»): los códigos y las ligas de una persona con una cuenta del negocio, y lo que el negocio anota de cada conversación (etiqueta, asignada a, resuelta), se van con las personas, las cuentas y las conversaciones.
    ec_conn_biz_codes: { action: WIPE, group: 'captures' },
    ec_conn_biz_links: { action: WIPE, group: 'captures' },
    ec_conn_thread_meta: { action: WIPE, group: 'captures' },
    // Mi cartera · Calendario (2026-12-18): los eventos propios de las PERSONAS se van con ellas (lo que el Calendario junta de otros servicios no se guarda aquí).
    ec_cal_events: { action: WIPE, group: 'captures' },
    // Mi cartera · Capacitación (2026-12-21): los planes, las capacitaciones, a quién se le dio cada plan, el avance de cada persona y los bloqueos son de las PERSONAS: se van con ellas.
    ec_train_plans: { action: WIPE, group: 'captures' },
    ec_train_items: { action: WIPE, group: 'captures' },
    ec_train_assign: { action: WIPE, group: 'captures' },
    ec_train_prog: { action: WIPE, group: 'captures' },
    ec_train_blocks: { action: WIPE, group: 'captures' },
    ec_train_sections: { action: WIPE, group: 'captures' },
    ec_train_resp: { action: WIPE, group: 'captures' },
    ec_train_questions: { action: WIPE, group: 'captures' },
    ec_train_attempts: { action: WIPE, group: 'captures' },
    ec_train_signatures: { action: WIPE, group: 'captures' },
    ec_train_certs: { action: WIPE, group: 'captures' },
    ec_train_files: { action: WIPE, group: 'captures' }, // la biblioteca de cada persona (los archivos viven en R2 bajo train/)
    ec_train_file_links: { action: WIPE, group: 'captures' },
    ec_train_plan_files: { action: WIPE, group: 'captures' }, // archivos que son material de TODO un plan
    ec_train_ext_certs: { action: WIPE, group: 'captures' },
    ec_train_biz_codes: { action: WIPE, group: 'captures' }, // «De mi negocio» (pieza 4): los códigos de un solo uso para ligar Umbral con la cuenta de empleado
    ec_person_employee_links: { action: WIPE, group: 'captures' }, // y las ligas ya hechas (persona ↔ negocio como empleado)
    ec_person_link_codes: { action: WIPE, group: 'captures' }, // «Mi código»: los códigos de la persona (viven minutos)
    ec_person_link_requests: { action: WIPE, group: 'captures' }, // y las solicitudes de un negocio que ella acepta o no
    chk_places: { action: WIPE, group: 'captures' }, // CHECADOR (2026-12-22): los lugares de checada de cada negocio
    chk_shifts: { action: WIPE, group: 'captures' }, // el turno de cada persona
    chk_days: { action: WIPE, group: 'captures' }, // el calendario de la empresa (descansos, festivos, vacaciones…)
    chk_rules: { action: WIPE, group: 'captures' }, // las reglas de cada negocio (tolerancias, tiempo extra, «tiempo por tiempo»)
    chk_punches: { action: WIPE, group: 'captures' }, // cada checada (la ubicación va cifrada con CHECADOR_ENC_KEY)
    chk_tt_requests: { action: WIPE, group: 'captures' }, // las solicitudes de «tiempo por tiempo»
    chk_consents: { action: WIPE, group: 'captures' }, // quién aceptó el aviso de la ubicación
    chk_extra: { action: WIPE, group: 'captures' }, // el tiempo extra que alguien agregó y RH autoriza
    // CHECADOR PERSONAL (2026-12-22): lo que cada PERSONA de Umbral guarda para ella sola (cuelga de ec_persons; sin client_id)
    chkp_places: { action: WIPE, group: 'captures' }, // sus lugares (el punto va cifrado con CHECADOR_ENC_KEY)
    chkp_jornada: { action: WIPE, group: 'captures' }, // su jornada (minutos por día de la semana)
    chkp_jornada_kinds: { action: WIPE, group: 'captures' }, // la jornada de sus otros registros (Equipo, Empleos, Trabajos)
    chkp_plans: { action: WIPE, group: 'captures' }, // «Mi jornada» por periodos: cada cuánto va, su horario y los días que se repiten
    chkp_plan_periods: { action: WIPE, group: 'captures' }, // los días marcados de cada quincena o mes
    chkp_days: { action: WIPE, group: 'captures' }, // «Tu año»: los días que marcó (festivo, vacaciones…)
    chkp_punches: { action: WIPE, group: 'captures' }, // cada checada suya (la ubicación va cifrada)
    chkp_consents: { action: WIPE, group: 'captures' }, // si aceptó el aviso de la ubicación
    chkp_prefs: { action: WIPE, group: 'captures' }, // las opciones de su Mi jornada (hora de entrada y avisos de olvido; todo apagado de fábrica)
    chkp_corrections: { action: WIPE, group: 'captures' }, // sus «Corregir una checada» (motivo y hora real; la marca «Corregida por ti»)
    chkp_notice_sent: { action: WIPE, group: 'captures' }, // qué avisos de olvido del Checador ya se le mandaron (sin textos ni cifras)
    chkw_clients: { action: WIPE, group: 'captures' }, // «Mis trabajos»: sus clientes (nombre y contacto cifrados)
    chkw_visits: { action: WIPE, group: 'captures' }, // cada visita suya (nota, sitio y enlace van cifrados)
    chkw_actions: { action: WIPE, group: 'captures' }, // para no repetir una marca mandada dos veces
    chkw_prefs: { action: WIPE, group: 'captures' }, // cómo se presenta con el cliente
    chkt_groups: { action: WIPE, group: 'captures' }, // Checador «Mi equipo»: los grupos que arma una persona con su equipo
    chkt_shifts: { action: WIPE, group: 'captures' }, // el horario de cada grupo (hora de entrada y minutos por día)
    chkt_places: { action: WIPE, group: 'captures' }, // los lugares del grupo (el punto va cifrado con CHECADOR_ENC_KEY)
    chkt_members: { action: WIPE, group: 'captures' }, // los integrantes y lo que aceptaron
    chkt_invites: { action: WIPE, group: 'captures' }, // las invitaciones de un solo uso (solo su huella)
    chkt_punches: { action: WIPE, group: 'captures' }, // cada checada de un integrante en un grupo (la ubicación va cifrada)
    chkt_days: { action: WIPE, group: 'captures' }, // «el año» de un grupo: festivos, vacaciones…
    chkt_extra: { action: WIPE, group: 'captures' }, // tiempo extra que alguien pidió que le cuenten (la nota va cifrada)
    chkt_faces: { action: WIPE, group: 'captures' }, // foto al checar: el permiso de cada integrante y su foto de referencia (cifrada)
    chkt_photos: { action: WIPE, group: 'captures' }, // foto al checar: las fotos de las checadas (cifradas; se borran a los 30 días)
    mi_face_keys: { action: WIPE, group: 'captures' }, // Face ID o huella para checar: la llave PÚBLICA de cada celular de una persona (endMiFaceDb.js)
    ec_train_cert_seq: { action: WIPE, group: 'captures' },
    training_sessions: { action: WIPE, group: 'captures' }, // TI › Configuración Compañía › Sesiones de capacitación (las registra el implementador)
    // Capacitación (Daniel, 2026-12-21): las capacitaciones del negocio, las personas elegidas y el avance de cada una (cuelgan de clients/trn_trainings: se van con ellos)
    trn_trainings: { action: WIPE, group: 'captures' },
    trn_people: { action: WIPE, group: 'captures' },
    trn_progress: { action: WIPE, group: 'captures' },
    training_session_attendees: { action: WIPE, group: 'captures' },
    implementations: { action: WIPE, group: 'captures' }, // TI › Implementación Inicial (la lleva el implementador de SaaS)
    implementation_levels: { action: WIPE, group: 'captures' },
    implementation_events: { action: WIPE, group: 'captures' },
    implementation_tasks: { action: WIPE, group: 'captures' },
    implementation_activities: { action: WIPE, group: 'captures' }, // las actividades que se agregan a cada nivel del Cronograma
    implementation_notes: { action: WIPE, group: 'captures' }, // las notas de cada nivel del Cronograma (pieza 2; los comentarios son thread_comments)
    implementation_accepted_pendings: { action: WIPE, group: 'captures' }, // los pendientes menores que se aceptaron al liberar una compañía (por client_id; sin clasificar desde la pieza 2 de Etapa y Liberar)
    work_plans: { action: WIPE, group: 'captures' }, // Planes de trabajo: los planes privados de cada persona (2026-11-19)
    work_plan_items: { action: WIPE, group: 'captures' }, // y sus renglones (niveles, actividades y subactividades)
    work_plan_templates: { action: WIPE, group: 'captures' }, // Planes de trabajo › Plantillas: los moldes privados de cada persona (3c)
    work_plan_template_items: { action: WIPE, group: 'captures' }, // y los renglones de cada molde
    work_plan_members: { action: WIPE, group: 'captures' }, // con quién se comparte cada plan y su rol (2a)
    work_plan_user_prefs: { action: WIPE, group: 'captures' }, // fijado propio y «ya lo vi» de quien no es dueño del plan (2a)
    team_activities: { action: WIPE, group: 'captures' }, // Administración de Equipo de Trabajo: las actividades (2026-11-19)
    team_activity_assignees: { action: WIPE, group: 'captures' }, // y quién las tiene y en qué va cada persona
    team_activity_events: { action: WIPE, group: 'captures' }, // y todo movimiento (la línea del tiempo)
    team_activity_claimers: { action: WIPE, group: 'captures' }, // pieza 2: las personas elegidas para tomar una actividad por asignar
    team_activity_passes: { action: WIPE, group: 'captures' }, // y los pases de una persona a otra (con su aprobación)
    team_workdays: { action: WIPE, group: 'captures' }, // pieza 4: dónde trabajó cada persona cada día
    team_recurrences: { action: WIPE, group: 'captures' }, // pieza 6: las periódicas que se repiten solas (cada cuánto, desde cuándo y con quién)
    user_photos: { action: WIPE, group: 'clientUsers' }, // la foto de cada usuario (se va con sus usuarios)
    thread_comments: { action: WIPE, group: 'captures' }, // Hilos de comentarios genéricos (renglones y planes de trabajo, y los que vengan): inmutables, solo se van con la compañía (2b)
    thread_comment_mentions: { action: WIPE, group: 'captures' }, // a quién menciona cada comentario
    thread_reads: { action: WIPE, group: 'captures' }, // hasta qué comentario leyó cada persona en cada hilo
    chat_conversations: { action: WIPE, group: 'captures' }, // Mensajes: quiénes son las dos personas de cada chat 1 a 1 (los mensajes son thread_comments de tipo 'chat') (2c)
    chat_groups: { action: WIPE, group: 'captures' }, // Conecta: los grupos (nombre y quién los creó); sus mensajes son thread_comments de tipo 'chat-group' (2026-11-30)
    chat_group_members: { action: WIPE, group: 'captures' }, // y sus integrantes (rol, cuándo entraron y salieron)
    thread_comment_reactions: { action: WIPE, group: 'captures' }, // Conecta: las reacciones (Enterado, Me gusta, De acuerdo) a cada mensaje
    thread_comment_edits: { action: WIPE, group: 'captures' }, // Conecta: el texto anterior de cada mensaje editado (la administración lo revisa)
    thread_attachments: { action: WIPE, group: 'captures' }, // Conecta: archivos y fotos enviados en chats y grupos (el archivo vive dentro de la base)
    table_column_formats: { action: WIPE, group: 'captures' }, // formato de columnas de cada tabla («Para todos» y por persona; el ⋮ del encabezado)
    chat_channels: { action: WIPE, group: 'captures' }, // Conecta › Canales: los canales por sitio, departamento, área, centro de costos o puesto (los integrantes se calculan, no se guardan; sus mensajes son thread_comments de tipo 'channel') (etapa 2B)
    announcements: { action: WIPE, group: 'captures' }, // Conecta › Comunicados: los avisos de la dirección (etapa 2)
    announcement_recipients: { action: WIPE, group: 'captures' }, // y a quién le llegó cada uno, cuándo lo leyó y su «Enterado»
    client_login_configs: { action: WIPE, group: 'captures' }, // Apps Nuestros Clientes: el inicio de sesión personalizado de cada cliente
    client_login_slug_aliases: { action: WIPE, group: 'captures' }, // las claves anteriores de cada cliente (su QR impreso sigue abriendo; 2026-11-24)
    sku_requests: { action: WIPE, group: 'captures' },
    sku_request_events: { action: WIPE, group: 'captures' },
    fixed_assets: { action: WIPE, group: 'captures' }, // Alta Activos (2026-11-12)
    asset_authorizations: { action: WIPE, group: 'captures' }, // autorización del jefe directo para usar y editar activos (2026-11-13)
    asset_model_photos: { action: WIPE, group: 'captures' }, // fotos de las 6 caras de cada modelo de activo (2026-11-13)
    asset_calibrations: { action: WIPE, group: 'captures' }, // certificados de calibración y su archivo (Calibraciones, 2026-11-13)
    asset_calibration_points: { action: WIPE, group: 'captures' }, // puntos medidos de cada certificado: valor patrón, valor leído y tolerancia (Calibraciones, 2026-12-23)
    asset_limits: { action: WIPE, group: 'captures' }, // el límite de cada activo en cada criterio (Alta Activos, 2026-11-13)
    asset_readings: { action: WIPE, group: 'captures' }, // Operaciones > Lecturas (2026-11-13)
    asset_alert_episodes: { action: WIPE, group: 'captures' }, // alertas por activo con su historial (2026-11-13)
    maintenance_programs: { action: WIPE, group: 'captures' }, // Mantenimiento Preventivo: programas (2026-11-13)
    maintenance_runs: { action: WIPE, group: 'captures' }, // lo que se hizo en cada programa
    maintenance_faults: { action: WIPE, group: 'captures' }, // Mantenimiento Correctivo: fallas
    maintenance_photos: { action: WIPE, group: 'captures' }, // fotos de las corridas y de las fallas
    // Pantallas anteriores que seguían sin clasificar (todas son datos de cada cliente o fotos que cuelgan de sus registros; ninguna es catálogo de la plataforma)
    cleaning_records: { action: WIPE, group: 'captures' }, // Operaciones > Limpieza
    cleaning_photos: { action: WIPE, group: 'captures' },
    incidents: { action: WIPE, group: 'captures' }, // Operaciones > Incidentes
    incident_photos: { action: WIPE, group: 'captures' },
    safety_checks: { action: WIPE, group: 'captures' }, // Operaciones > Seguridad
    safety_check_photos: { action: WIPE, group: 'captures' },
    temperature_records: { action: WIPE, group: 'captures' }, // Operaciones > Temperaturas
    temperature_photos: { action: WIPE, group: 'captures' },
    manual_orders: { action: WIPE, group: 'captures' }, // Operaciones > Pedido Manual
    manual_order_lines: { action: WIPE, group: 'captures' },
    manual_order_deliveries: { action: WIPE, group: 'captures' },
    code_relations: { action: WIPE, group: 'captures' }, // Relación Código
    code_ship_relations: { action: WIPE, group: 'captures' }, // Relación Código Envío
    sku_distribution_units: { action: WIPE, group: 'captures' }, // Presentaciones de Distribución (UDM por distribución)
    storage_capacity: { action: WIPE, group: 'captures' }, // Capacidad de Almacenamiento
    client_layouts: { action: WIPE, group: 'captures' }, // el Layout dibujado de cada centro de costos
    article_categories: { action: WIPE, group: 'captures' },
    unit_types: { action: WIPE, group: 'captures' },
    catalog_value_requests: { action: WIPE, group: 'captures' },
    catalog_value_request_hops: { action: WIPE, group: 'captures' },
    support_materials: { action: WIPE, group: 'captures' },
    support_cases: { action: WIPE, group: 'captures' }, // Soporte por niveles: los casos (2026-11-18)
    support_case_files: { action: WIPE, group: 'captures' }, // y sus evidencias (capturas, grabaciones de pantalla, archivos)
    support_case_moves: { action: WIPE, group: 'captures' }, // los traspasos de cada caso (subió o se devolvió, con su motivo y lo que se hizo)
    support_case_people: { action: WIPE, group: 'captures' }, // los avisos e invitaciones de cada caso (y a quién subieron)
    support_case_closures: { action: WIPE, group: 'captures' }, // lo que se resolvió, cerró, no quedó conforme o se reabrió de cada caso
    support_help_articles: { action: WIPE, group: 'clientSettings' }, // TI › Catálogos › Errores y ayuda: la ayuda rápida (Nivel 0) que arma cada empresa
    support_help_uses: { action: WIPE, group: 'captures' }, // cada «me sirvió» o «no me sirvió» de la ayuda rápida
    support_interrupts: { action: WIPE, group: 'captures' }, // lo que decidió quien atendía algo cuando llegó un caso Urgente (pausar o terminar primero)
    support_case_ratings: { action: WIPE, group: 'captures' }, // las calificaciones: del usuario a la atención y entre niveles al recibir o pasar un caso
    support_case_attempts: { action: WIPE, group: 'captures' }, // los intentos de contacto con el usuario antes de cerrar un caso sin respuesta
    support_generals: { action: WIPE, group: 'captures' }, // los Soportes generales (SG-0007): lo que se abre cuando un caso Preventivo puede afectar a más personas con el mismo rol
    support_access_requests: { action: WIPE, group: 'captures' }, // los accesos que la Mesa de ayuda pidió para quien reportó
    support_case_messages: { action: WIPE, group: 'captures' }, // y el chat de cada caso (mensajes, notas internas y renglones del sistema)
    // Personalización y reglas de cada cliente
    field_fill_rules: { action: WIPE, group: 'clientSettings' },
    support_map: { action: WIPE, group: 'clientSettings' }, // Admin > Mapa de soporte: los ajustes de Soporte de cada empresa (2026-11-18)
    qr_locks: { action: WIPE, group: 'clientSettings' }, // los candados de los QR de cada centro (pedir inicio de sesión, registro)
    saved_layouts: { action: WIPE, group: 'clientSettings' },
    saved_searches: { action: WIPE, group: 'clientSettings' },
    user_favorite_views: { action: WIPE, group: 'clientSettings' }, // Vistas favoritas de cada persona (pantalla + filtros + acomodo)
    user_button_notices: { action: WIPE, group: 'clientSettings' }, // Configuración de botones de la compañía: hasta qué versión de cada regla ya vio cada persona (el aviso «tu compañía lo cambió»)
    user_filter_usage: { action: WIPE, group: 'clientSettings' }, // Recurrentes: los filtros que cada persona repite (solo qué columnas filtró y con qué valores)
    user_filter_usage_hidden: { action: WIPE, group: 'clientSettings' }, // Recurrentes: los que cada persona ocultó
    user_screen_visits: { action: WIPE, group: 'clientSettings' }, // Marcadores › «Los que más uso»: qué pantallas abre cada persona (solo el archivo y su nombre)
    voice_audio: { action: KEEP, group: 'system' }, // el audio de las voces de los recorridos ya generado: es de la plataforma (se identifica por voz + texto, no por cliente) y no se vuelve a pagar
    voice_audio_log: { action: WIPE, group: 'clientSettings' }, // cuántos caracteres sintetizó cada cliente (tope diario y posible cobro por consumo)
    explain_docs: { action: WIPE, group: 'clientSettings' }, // los documentos con versión de «Explicar el análisis» (presentaciones y videos armados; los archivos huérfanos de la carpeta explain/docs los limpia el servidor al arrancar)
    explain_jobs: { action: WIPE, group: 'clientSettings' }, // los videos de «Explicar este análisis» que pidió cada persona (el .mp4 vive en la carpeta explain; se limpia solo si ya no tiene fila)
    user_access_seen: { action: WIPE, group: 'clientSettings' }, // Accesos nuevos: las pantallas que cada persona ya conoce en cada departamento/área
    column_color_level_overrides: { action: PARTIAL, group: 'clientSettings', where: CLIENT_LEVELS_WHERE },
    classification_level_overrides: { action: PARTIAL, group: 'clientSettings', where: CLIENT_LEVELS_WHERE },
    permission_order_level_overrides: { action: PARTIAL, group: 'clientSettings', where: CLIENT_LEVELS_WHERE },
    intelligent_reports: { action: WIPE, group: 'clientSettings' },
    intelligent_report_columns: { action: WIPE, group: 'clientSettings' },
    scheduled_reports: { action: WIPE, group: 'clientSettings' },
    // Solicitudes y alertas
    pending_changes: { action: WIPE, group: 'requests' },
    calibration_alerts: { action: WIPE, group: 'requests' }, // avisos de calibración ya generados (uno por certificado y momento)
    maintenance_alerts: { action: WIPE, group: 'requests' }, // avisos de mantenimiento ya generados (uno por programa, fecha y momento; uno por falla y motivo)
    column_color_requests: { action: WIPE, group: 'requests' },
    access_denied_alerts: { action: WIPE, group: 'requests' },
    saas_tree_notices: { action: WIPE, group: 'requests' },
    // Historiales de cambios (de clientes y también de la configuración, a petición de Daniel)
    data_table_changes: { action: WIPE, group: 'history' },
    business_sector_changes: { action: WIPE, group: 'history' },
    master_permission_change_log: { action: WIPE, group: 'history' },
    plan_changes: { action: WIPE, group: 'history' },
    saas_master_change_log: { action: WIPE, group: 'history' },
    saas_table_changes: { action: WIPE, group: 'history' },
    saas_user_changes: { action: WIPE, group: 'history' },

    // ---- Configuración: no se toca ----
    // Árbol Maestro (Estatus, orden, clasificación, colores, costos)
    master_cost_settings: { action: KEEP, group: 'masterTree' },
    master_permission_classification_colors: { action: KEEP, group: 'masterTree' },
    master_permission_classification_overrides: { action: KEEP, group: 'masterTree' },
    master_permission_cost: { action: KEEP, group: 'masterTree' },
    master_permission_order: { action: KEEP, group: 'masterTree' },
    master_permission_status: { action: KEEP, group: 'masterTree' },
    access_relations: { action: KEEP, group: 'masterTree' }, // Relación de Accesos (SaaS): mínimo indispensable y lo que toca de cada acceso, parte de la configuración del Árbol Maestro
    module_costs: { action: KEEP, group: 'masterTree' },
    saas_classification_colors: { action: KEEP, group: 'masterTree' },
    saas_classification_overrides: { action: KEEP, group: 'masterTree' },
    saas_master_order: { action: KEEP, group: 'masterTree' },
    saas_master_status: { action: KEEP, group: 'masterTree' },
    // Giros de negocio
    business_sector_types: { action: KEEP, group: 'giros' },
    business_sectors: { action: KEEP, group: 'giros' },
    sector_grants: { action: KEEP, group: 'giros' },
    sector_permission_cost_adjust: { action: KEEP, group: 'giros' },
    sector_permission_order: { action: KEEP, group: 'giros' },
    // Planes
    plans: { action: KEEP, group: 'plans' },
    plan_grants: { action: KEEP, group: 'plans' },
    plan_permission_cost_adjust: { action: KEEP, group: 'plans' },
    plan_permission_costs: { action: KEEP, group: 'plans' },
    saas_price_list: { action: KEEP, group: 'plans' }, // Cobro, pieza 2: lo que SGN cobra al mes por cada apartado suelto (lista de precios de SGN; no es de ninguna compañía)
    saas_price_settings: { action: KEEP, group: 'plans' }, // Cobro, pieza 2: la moneda de la lista y la cuota por cliente final (una sola fila de SGN); pieza 3: también el modo «Cobra SGN / Cobra el negocio» y el porcentaje de SGN
    billing_usage_peaks: { action: WIPE, group: 'clients' }, // Cobro, pieza 2: el máximo de usuarios y de centros de costo de cada compañía en cada mes (son de la compañía; se van con ella)
    // Equipo SaaS y lo suyo
    saas_user_grants: { action: KEEP, group: 'saasTeam' },
    saas_support_scope: { action: KEEP, group: 'saasTeam' }, // Equipo SaaS: giros y departamentos que atiende cada cuenta en el Soporte (Nivel 4)
    saas_support_rules: { action: KEEP, group: 'saasTeam' }, // Soporte › Reglas de atención: las reglas de GEIPSA (una sola fila, valen para todos los clientes), son de GEIPSA y no de una empresa (2026-11-22)
    change_rule_overrides: { action: KEEP, group: 'saasTeam' }, // Reglas de cambio (Modelo vivo, decisión 2): los textos propios y las líneas ocultas que SGN dejó en la tabla de reglas; valen para todas las compañías (2026-12-10)
    change_rule_notes: { action: KEEP, group: 'saasTeam' }, // las «Notas de SGN» de cada regla de cambio (el historial va en saas_table_changes, que sí se borra)
    legal_documents: { action: KEEP, group: 'saasTeam' }, // los textos legales (Aviso de privacidad y Términos) que SGN publicó: valen para todas las compañías y nunca se cambian ni se borran (el historial va en saas_table_changes)
    legal_acceptances: { action: PARTIAL, group: 'clientUsers', where: "subject_kind = 'person' OR subject_id NOT IN (SELECT id FROM users WHERE client_id IS NULL)" }, // «Acepto» (Privacidad y términos, Pieza 2): quién aceptó qué versión de los textos legales; se van las de las cuentas de clientes y las de las personas de Umbral, y se quedan las del equipo SaaS (que el Reinicio conserva)
    privacy_requests: { action: WIPE, group: 'clientUsers' }, // «Pedir copia / Pedir que eliminen mi cuenta» (Privacidad y términos, Pieza 3): peticiones de las cuentas de las compañías a su administración; son de las cuentas de clientes y se van con ellas (el equipo SaaS no pide por aquí)
    saas_personal_order: { action: KEEP, group: 'saasTeam' },
    saas_saved_layouts: { action: KEEP, group: 'saasTeam' },
    saas_saved_searches: { action: KEEP, group: 'saasTeam' },
    // Catálogos y APPs
    geo_countries: { action: KEEP, group: 'catalogs' },
    geo_states: { action: KEEP, group: 'catalogs' },
    geo_municipalities: { action: KEEP, group: 'catalogs' },
    geo_localities: { action: KEEP, group: 'catalogs' },
    geo_streets: { action: KEEP, group: 'catalogs' },
    saas_apps: { action: KEEP, group: 'catalogs' },
    saas_app_screens: { action: KEEP, group: 'catalogs' },
    saas_app_screen_fields: { action: KEEP, group: 'catalogs' },
    // Sistema (banderas de migraciones y estado)
    schema_migrations_data: { action: KEEP, group: 'system' },
    system_state: { action: KEEP, group: 'system' },
    push_vapid: { action: KEEP, group: 'system' }, // Conecta etapa 3: las llaves del servidor para los avisos al celular (si se borraran, todos los celulares tendrían que activar de nuevo)
    user_sessions: { action: WIPE, group: 'captures' }, // Sesión única por cuenta (2026-12-10): la sesión abierta de cada cuenta en la Web y en la App; tras un Reinicio todas las sesiones ya no valen (sessions_valid_after), así que no queda nada que conservar
    user_session_events: { action: PARTIAL, group: 'history', where: 'client_id IS NOT NULL' }, // historial de inicios y cierres de sesión (retención 180 días, 500 por cuenta): se van los de las cuentas de clientes (esas cuentas ya no existen y no deben quedar direcciones de red de personas borradas); los del equipo SaaS, que sí siguen, se conservan como auditoría
    user_totp: { action: PARTIAL, group: 'clientUsers', where: 'user_id NOT IN (SELECT id FROM users WHERE client_id IS NULL)' }, // doble verificación (2026-12-10): se van las de las cuentas de clientes; la de las cuentas del equipo SaaS (que se conservan) NO se toca, o el Reinicio les quitaría la 2FA sin avisar. El criterio es «todo menos las del equipo SaaS» para no depender de si las cuentas ya se borraron
    user_totp_recovery: { action: PARTIAL, group: 'clientUsers', where: 'user_id NOT IN (SELECT id FROM users WHERE client_id IS NULL)' }, // sus códigos de recuperación, con el mismo criterio
    push_subscriptions: { action: WIPE, group: 'captures' }, // cada celular o navegador que activó avisos
    push_native_devices: { action: WIPE, group: 'captures' }, // Conecta etapa 6: cada celular con la App de Android que activó avisos (Firebase)
    push_prefs: { action: WIPE, group: 'captures' }, // qué avisos quiere cada persona y su horario silencioso
    push_sent: { action: WIPE, group: 'captures' }, // a qué avisos ya se le notificó a cada persona (para no repetir)
    push_pending: { action: WIPE, group: 'captures' }, // avisos que esperan a que termine el horario silencioso
    calls: { action: WIPE, group: 'captures' }, // Conecta etapa 4: cada llamada (voz o video) de un chat, grupo, canal o reunión, con su sala en Daily
    call_participants: { action: WIPE, group: 'captures' }, // a quién se llamó y quién la rechazó
    call_sessions: { action: WIPE, group: 'captures' }, // cada vez que alguien entró y salió de una llamada (de ahí salen los minutos del mes)
    call_settings: { action: WIPE, group: 'captures' }, // el tope de minutos del mes de cada compañía
    meetings: { action: WIPE, group: 'captures' }, // reuniones programadas
    meeting_invitees: { action: WIPE, group: 'captures' }, // a quién se invitó y si confirmó
    meeting_agreements: { action: WIPE, group: 'captures' },
    user_presence: { action: WIPE, group: 'captures' }, // Conecta etapa 5: el estado de cada persona (disponible, ocupada, ausente, No molestar), su mensaje y la última señal de su pantalla // los acuerdos de cada reunión (y a qué actividad de un plan se volvieron)
};

const GROUPS_TO_DELETE = ['clients', 'clientUsers', 'organization', 'captures', 'clientSettings', 'requests', 'history'];
const GROUPS_TO_KEEP = ['masterTree', 'giros', 'plans', 'saasTeam', 'catalogs', 'system'];
const MAX_BACKUP_AGE_MS = 60 * 60 * 1000;
const BACKUP_ID_PATTERN = /^sgn-respaldo-\d{8}-\d{6}$/;
// Los archivos en el almacenamiento de objetos (R2): evidencias y material de apoyo de los clientes, y la biblioteca de Capacitación de las personas (train/).
const FILE_PREFIXES = ['evidence/', 'material-apoyo/', 'train/'];

function pad(n) { return String(n).padStart(2, '0'); }
function stampFor(date) {
    return `${date.getFullYear()}${pad(date.getMonth() + 1)}${pad(date.getDate())}-${pad(date.getHours())}${pad(date.getMinutes())}${pad(date.getSeconds())}`;
}

function createSystemReset(db, dataDir) {
    const backupsDir = path.join(dataDir, 'backups');

    function tableNames() {
        return db.prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' ORDER BY name").all().map((r) => r.name);
    }
    // Los nombres de tabla se interpolan en el SQL, pero solo si están en TABLES (o salen de la propia base): nunca vienen de una petición.
    function count(table, where) {
        return db.prepare(`SELECT COUNT(*) AS n FROM "${table}"${where ? ` WHERE ${where}` : ''}`).get().n;
    }
    function unclassified() {
        return tableNames().filter((name) => !TABLES[name]);
    }

    // Qué se borraría y qué se conservaría, por tabla, sin tocar nada.
    function preview() {
        const missing = unclassified();
        if (missing.length) return { ok: false, unclassified: missing, rows: [] };
        const rows = tableNames().map((table) => {
            const rule = TABLES[table];
            const total = count(table);
            const toDelete = rule.action === WIPE ? total : rule.action === PARTIAL ? count(table, rule.where) : 0;
            return { table, action: rule.action, group: rule.group, total, toDelete };
        });
        return { ok: true, unclassified: [], rows };
    }

    function readMeta(file) {
        try { return JSON.parse(fs.readFileSync(path.join(backupsDir, file), 'utf8')); } catch { return null; }
    }
    function listBackups() {
        if (!fs.existsSync(backupsDir)) return [];
        return fs.readdirSync(backupsDir)
            .filter((f) => f.endsWith('.json'))
            .map(readMeta)
            .filter((m) => m && m.id && fs.existsSync(path.join(backupsDir, m.file)))
            .sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
    }
    function lastBackup() {
        return listBackups()[0] || null;
    }
    function backupFilePath(id) {
        if (!BACKUP_ID_PATTERN.test(String(id || ''))) return null;
        const file = path.join(backupsDir, `${id}.sqlite`);
        return fs.existsSync(file) ? file : null;
    }

    // Copia completa y consistente de la base (VACUUM INTO) que se revisa antes de darla por buena: se abre aparte, se le pasa el
    // integrity_check y se compara que tenga las mismas tablas que la base viva.
    function createBackup() {
        fs.mkdirSync(backupsDir, { recursive: true });
        const id = `sgn-respaldo-${stampFor(new Date())}`;
        const file = path.join(backupsDir, `${id}.sqlite`);
        if (fs.existsSync(file)) throw new Error('Ya hay un respaldo de este mismo segundo; intenta de nuevo.');
        db.prepare('VACUUM INTO ?').run(file);
        const copy = new Database(file, { readonly: true });
        let integrity;
        let tables;
        try {
            integrity = copy.prepare('PRAGMA integrity_check').get().integrity_check;
            tables = copy.prepare("SELECT COUNT(*) AS n FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%'").get().n;
        } finally {
            copy.close();
        }
        const meta = {
            id,
            file: `${id}.sqlite`,
            size: fs.statSync(file).size,
            sha256: crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex'),
            integrity,
            tables,
            createdAt: new Date().toISOString(),
            ok: integrity === 'ok' && tables === tableNames().length,
        };
        fs.writeFileSync(path.join(backupsDir, `${id}.json`), JSON.stringify(meta));
        return meta;
    }

    function backupIsFresh(meta, now = Date.now()) {
        return !!(meta && meta.ok && now - Date.parse(meta.createdAt) <= MAX_BACKUP_AGE_MS);
    }

    // El borrado. Exige un respaldo bueno y reciente y que todas las tablas estén clasificadas; corre en UNA transacción (si algo falla,
    // no se borra nada) con las llaves foráneas diferidas al final. Reinicia la numeración de las tablas que se vacían; la de `users` no
    // se toca a propósito, para que el id de un usuario borrado nunca se reutilice (una sesión vieja no debe coincidir con un usuario nuevo).
    function run() {
        const pv = preview();
        if (!pv.ok) {
            const err = new Error(`Hay tablas sin clasificar: ${pv.unclassified.join(', ')}`);
            err.code = 'unclassified-tables';
            throw err;
        }
        const backup = lastBackup();
        if (!backupIsFresh(backup)) {
            const err = new Error('Se necesita un respaldo de la última hora.');
            err.code = 'backup-required';
            throw err;
        }
        const deleted = {};
        db.transaction(() => {
            db.exec('PRAGMA defer_foreign_keys = ON');
            for (const row of pv.rows) {
                const rule = TABLES[row.table];
                if (rule.action === KEEP) continue;
                db.prepare(`DELETE FROM "${row.table}"${rule.action === PARTIAL ? ` WHERE ${rule.where}` : ''}`).run();
                if (row.table === 'users') continue;
                if (rule.action === WIPE) {
                    db.prepare('DELETE FROM sqlite_sequence WHERE name = ?').run(row.table);
                } else {
                    const max = db.prepare(`SELECT COALESCE(MAX(id), 0) AS m FROM "${row.table}"`).get().m;
                    if (max > 0) db.prepare('UPDATE sqlite_sequence SET seq = ? WHERE name = ?').run(max, row.table);
                    else db.prepare('DELETE FROM sqlite_sequence WHERE name = ?').run(row.table);
                }
            }
            // Comprobación final, dentro de la misma transacción (si algo no cuadra, se deshace todo): lo que se borra quedó en cero, lo parcial
            // perdió exactamente lo previsto y lo que se conserva sigue con las mismas filas (un borrado en cascada no debe llevarse nada de ahí).
            // Los conteos se toman de la vista previa, no de lo que reporta cada DELETE: borrar un cliente ya borra en cascada parte de sus datos.
            for (const row of pv.rows) {
                const expected = row.action === WIPE ? 0 : row.total - row.toDelete;
                const left = count(row.table);
                if (left !== expected) throw new Error(`El reinicio no cuadró en ${row.table} (quedaron ${left}, se esperaban ${expected}); se deshizo todo.`);
                if (row.action !== KEEP) deleted[row.table] = row.toDelete;
            }
        })();
        // Libera las páginas con datos viejos (contraseñas, correos...) para que no queden restos dentro del archivo.
        try { db.exec('VACUUM'); } catch { /* no es crítico: el borrado ya se confirmó */ }
        const totalRows = Object.values(deleted).reduce((a, b) => a + b, 0);
        return { deleted, totalRows, backup };
    }

    return { preview, createBackup, listBackups, lastBackup, backupFilePath, backupIsFresh, run };
}

module.exports = { createSystemReset, TABLES, GROUPS_TO_DELETE, GROUPS_TO_KEEP, MAX_BACKUP_AGE_MS, FILE_PREFIXES, BACKUP_ID_PATTERN };
