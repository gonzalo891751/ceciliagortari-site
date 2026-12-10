-- 0015 · Altas de la 19.ª sesión ordinaria de 2026 (18/11).
-- Cotejadas con las fichas individuales y el informe oficial.
-- Requiere 0010. Conserva cualquier registro previo con el mismo ID o número de expediente.

WITH nuevos (numero, tipo, titulo, asunto, comisiones, norma) AS (
  VALUES
    ('20590', 'Declaración', '40.º aniversario de la Fundación Cardiológica Correntina', 'De interés el 40º aniversario de la Fundación Cardiológica Correntina (FUNCACORR).', '["Sobre Tablas"]', '468/26'),
    ('20591', 'Declaración', '103.º aniversario del Lipton Football Club', 'De interés el 103º aniversario de la fundación de Lipton Football Club.', '["Sobre Tablas"]', '469/26'),
    ('20592', 'Resolución', 'Fortalecimiento del sector tabacalero y participación en la reunión federal de productores', 'Solicita el tratamiento de las iniciativas nacionales destinadas al fortalecimiento del sector tabacalero y promover la participación de Corrientes en la reunión federal de productores del 17 de noviembre de 2026.', '["Producción, Industria, Comercio y Turismo"]', ''),
    ('20593', 'Declaración', 'Día Nacional del Donante Voluntario de Sangre', 'De interés las actividades en conmemoración del Día Nacional del Donante Voluntario de Sangre.', '["Sobre Tablas"]', '470/26'),
    ('20604', 'Resolución', 'Inspección técnica de ocho establecimientos educativos', 'Solicita al Poder Ejecutivo, disponga la inspección técnica de ocho establecimientos educativos ubicados en los departamentos de Lavalle, Goya, General Paz y Esquina.', '["Educación, Cultura, Ciencia y Tecnología"]', ''),
    ('20605', 'Ley', 'Compensación por rectoría y gestión integral en escuelas secundarias rurales', 'Compensación Especial por Rectoría y Gestión Integral en Escuelas Secundarias Rurales.', '["Educación, Cultura, Ciencia y Tecnología"]', ''),
    ('20606', 'Declaración', 'Estudiantes de la UNNE finalistas del concurso Desafío Pro Bono 2026', 'De interés la participación de los estudiantes de la Facultad de Derecho y Ciencias Sociales y Políticas de la Universidad Nacional del Nordeste: Emiliano J. Salvador Martínez, Nicolás A. Anocibar, Fernanda A. Sainz, Marcos E. Leyes Pérez y Ana L. Cabrera Lagues, como finalistas de la 8ª Edición del Concurso Nacional “Desafío Pro Bono 2026”.', '["Sobre Tablas"]', '478/26'),
    ('20607', 'Ley', 'Régimen de los Consejos Escolares Municipales', 'Régimen de los Consejos Escolares Municipales.', '["Educación, Cultura, Ciencia y Tecnología"]', ''),
    ('20608', 'Ley', 'Día Provincial del Docente Rural', 'Día Provincial del Docente Rural.', '["Educación, Cultura, Ciencia y Tecnología"]', ''),
    ('20609', 'Declaración', 'Homenaje a los productores tabacaleros de Corrientes', 'De reconocimiento y homenaje a los productores tabacaleros de la Provincia, con motivo del Día Mundial del Productor Tabacalero.', '["Sobre Tablas"]', '479/26'),
    ('20614', 'Declaración', 'Día del Taquígrafo Parlamentario', 'De interés las actividades en conmemoración del Día del Taquígrafo Parlamentario.', '["Sobre Tablas"]', '484/26'),
    ('20615', 'Declaración', 'Día del Trabajador Judicial Argentino', 'De interés las actividades en conmemoración del Día del Trabajador Judicial Argentino.', '["Sobre Tablas"]', '485/26'),
    ('20617', 'Declaración', 'Día de la Educación Técnica', 'De interés las actividades en conmemoración del Día de la Educación Técnica.', '["Sobre Tablas"]', '486/26'),
    ('20637', 'Declaración', 'Reconocimiento a la ciclista goyana Sonia Ferrara', 'De beneplácito y reconocimiento a la ciclista goyana Sonia Ferrara por la medalla de oro obtenida en la prueba de persecución individual, categoría Máster Damas B, del Campeonato Argentino de Pista Máster y Elite II 2026.', '["Sobre Tablas"]', '496/26'),
    ('20640', 'Declaración', 'Reconocimiento a Richard Scófano por el Grammy Latino 2026', 'De interés el reconocimiento obtenido por el músico correntino Richard Alejandro Scófano, ganador de los premios Grammy Latino 2026 (Latin Grammy Awards 2026), en la categoría mejor Obra/Composición clásica, por su obra: Adagio de las tres y diez.', '["Sobre Tablas"]', '498/26'),
    ('20641', 'Declaración', '154.º aniversario de la fundación de Paso de la Patria', 'De interés el 154º aniversario de la fundación de Paso de la Patria.', '["Sobre Tablas"]', '467/26'),
    ('20642', 'Declaración', '294.º aniversario de la fundación de Saladas', 'De interés el 294º aniversario de la fundación de Saladas.', '["Sobre Tablas"]', '499/26'),
    ('20643', 'Declaración', 'Día Nacional de la Enfermería', 'De interés las actividades que se realicen en conmemoración del Día Nacional de la Enfermería.', '["Sobre Tablas"]', '500/26')
)
INSERT INTO projects (
  id, tipo, titulo, resumen, area_tema, responsable, estado_preparacion,
  fecha_objetivo_presentacion, fecha_presentacion, estado_tramite, created_at, updated_at,
  action_plan, tipo_autoria, autor_principal, comisiones, numero_expediente, titulo_oficial,
  firmantes, participacion, impulso, impulso_nota, norma_tipo, norma_numero, fecha_aprobacion,
  enlace_oficial, fuente, verificado_at
)
SELECT
  'EXP-' || n.numero, 'Proyecto de ' || n.tipo, n.titulo, '', '', 'Sin asignar', 'Presentado',
  '', '2026-11-18', CASE WHEN n.norma = '' THEN 'En comisiones' ELSE 'Aprobado' END,
  strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), strftime('%Y-%m-%dT%H:%M:%fZ', 'now'),
  '[]', 'acompanado', '', n.comisiones, n.numero, n.asunto,
  'Dips. Canteros, Fernández Recalde y Gortari.', 'bloque', 'pendiente', '',
  CASE WHEN n.norma = '' THEN '' ELSE n.tipo END, n.norma,
  CASE WHEN n.norma = '' THEN '' ELSE '2026-11-18' END,
  'https://hcdcorrientes.gov.ar/expedientes/' || n.numero || '/',
  'Ficha oficial de Diputados e informe de la sesión del 18/11/2026 (Informe-18-11-26-1.pdf).',
  '2026-12-10'
FROM nuevos n
WHERE NOT EXISTS (
  SELECT 1 FROM projects p WHERE p.numero_expediente = n.numero
)
ON CONFLICT(id) DO NOTHING;
