# 📖 Manual de Usuario de Alta Capacidad: Plataforma de Traspaso ETL y Auditoría (ResiPlus ➡️ ResiTevip)

## 🏢 Ecosistema AM System — Suite Modular de Migración, Gestión Binaria y Analítica

Este manual describe de forma exhaustiva el funcionamiento, la topología de archivos, la interfaz gráfica y los flujos operativos de la aplicación avanzada de traspaso. La herramienta automatiza los procesos de **Extracción, Transformación y Carga (ETL)**, integra un explorador distribuido de bases de datos, un motor de migración de archivos BLOB por lotes y un centro de analíticas en tiempo real.

---

## 📂 1. Topología de Archivos y Estructura del Sistema

Para el correcto mantenimiento de la plataforma, el administrador debe conocer la ubicación de los archivos de persistencia local que gestiona la capa de servicio del Backend (`ConsultasSqlService.cs`):

```text
C:\Proyectos\AMSTraspasosResiplusResivip\
├── SqlFiles\                             <-- Directorio Core de Scripts
│   ├── 001_Configuracion_Inicial.sql
│   ├── 005_Resiplus_Residentes.sql
│   ├── 006_Resiplus_Familiares.sql       <-- Algoritmo de desglose de nombres
│   ├── AsociacionConsultas.txt           <-- Almacena el orden de los scripts del panel
│   └── ConfigTablasBinarias.txt          <-- Lista blanca de tablas con blobs permitidas
├── appsettings.json                      <-- Cadenas de conexión seguras (IConfiguration)
└── asociaciones_scripts.txt              <-- Logs de emparejamiento de la UI

```

---

## ⚙️ 2. Requisitos Previos y Conectividad

Antes de iniciar cualquier flujo operativo, valide las siguientes condiciones en el entorno del servidor:

1. **Instancia SQL Server Activa:** El motor debe tener adjuntas y accesibles las bases de datos de origen (`ResiPlus`) y de destino (`ResiTevip`).
2. **Credenciales de Infraestructura:** El sistema opera bajo el perfil de administrador de base de datos `sa` utilizando las directivas de seguridad locales de la empresa.
3. **Estado de los Servicios:** El servicio de la API REST de .NET debe estar en ejecución. Se recomienda recargar el Frontend en Vue.js mediante la combinación `Ctrl + F5` al iniciar una sesión para limpiar la caché del navegador.

---

## 🖥️ 3. Guía de Uso Detallada por Módulos Interactivos

### 📊 Módulo 1: Dashboard y Centro de Analíticas (Métricas de Control)

Al iniciar la aplicación, el sistema carga por defecto el panel de mando supervisor, el cual automatiza el control de estado de la red.

```text
[ SERVIDOR SQL: ONLINE ]  --> (Peticiones automáticas de verificación Heartbeat)

```

* **Flujo de Operación:**
1. Observe el indicador superior izquierdo. Si el servidor sufre una caída, el badge cambiará a `OFFLINE` en color rojo y bloqueará los botones de acción por seguridad.
2. El panel central renderiza los KPIs de volumen físico leyendo directamente los recuentos absolutos del destino (Residentes, Personal, Usuarios, Documentos, Imágenes e Informes).
3. **Filtrado de Gráficos (Chart.js):** Utilice los selectores desplegables de **Año** y **Mes** situados sobre el gráfico lineal. Al cambiar los valores, la interfaz redibuja instantáneamente las tendencias de acceso de la base de datos `AyFaResidenciaAccesoGeneral` y actualiza el Top 10 de usuarios más activos del mes.



### 🏃‍♂️ Módulo 2: Lanzador Secuencial ETL y Gestor de Scripts

Este módulo es el encargado de realizar la migración relacional pura de la residencia. La ejecución debe ser estrictamente lineal para no corromper las restricciones de clave foránea.

```text
[Fase 001] ➔ [Fase 002] ➔ [Fase 003] ➔ [Fase 004] ➔ [Fase 005] ➔ [Fase 006 (Paso Crítico)]

```

* **Procedimiento de Ejecución del Traspaso:**
1. Introduzca en los campos de texto superiores los parámetros de entorno: **Ruta del Servidor**, **Base de Datos Origen** y **Base de Datos Destino**.
2. Establezca el `Timeout` de seguridad (se recomiendan 300 segundos para cargas normales).
3. Haga clic en el botón **Play (Icono Azul)** de la **Fase 001**.
4. Espere a que el indicador cambie a **Éxito (Badge Verde)**. El panel mostrará el número exacto de filas afectadas devuelto por el motor SQL (`@@ROWCOUNT`).
5. Repita el proceso secuencialmente hasta llegar a la **Fase 005 (Residentes)**.
6. **Ejecución de la Fase 006 (Familiares):** Al pulsar el play de esta fase, el sistema activa de forma automatizada el algoritmo de división de cadenas (`CHARINDEX` y `SUBSTRING`) para aislar nombres y apellidos, inyecta los datos en `dbo.Familiares` y, mediante un cruce protegido con el operador `COLLATE DATABASE_DEFAULT`, empareja los IDs autogenerados alimentando la tabla intermedia **`dbo.ResidenteFamiliar`** (Relación Muchos a Muchos).


* **Uso del Gestor Integrado de Scripts:**
* **Crear/Editar:** Haga clic sobre cualquier script de la lista lateral para cargar su código SQL en el editor web. Puede modificar las sentencias directamente desde la pantalla.
* **Guardar:** Pulse el botón "Guardar Cambios". El frontend lanzará una petición POST que reescribirá el archivo `.sql` de forma asíncrona en el servidor sin interrumpir las consultas activas.



### 🔍 Módulo 3: Explorador de Datos Distribuidos (Data Interviewer)

Módulo diseñado exclusivamente para las tareas de auditoría visual y comprobación de datos antes o después de lanzar un traspaso.

* **Procedimiento de Auditoría:**
1. Seleccione la base de datos a inspeccionar en el primer combo desplegable. El backend leerá el catálogo `sys.databases` y listará las opciones disponibles.
2. Seleccione la tabla concreta del segundo menú desplegable.
3. **Búsqueda e Inspección:** La rejilla de datos cargará de forma automática los registros utilizando **Paginación en Servidor** en bloques de 10 o 20 filas (operando mediante cláusulas `OFFSET / FETCH NEXT`).
4. **Uso de Filtros:** Escriba cualquier término de búsqueda en la cabecera de la columna deseada (ej. En la columna *Nombre* escriba "Juan"). El sistema aplicará filtros dinámicos basados en operadores `LIKE` parametrizados de forma segura contra ataques de Inyección SQL.
5. **Visualización de Columnas Complejas:** Si la tabla contiene columnas con imágenes o firmas, el explorador transformará los vectores de bytes (`byte[]`) en cadenas de texto **Base64** seguras, impidiendo que el visor web colapse o rompa el formato JSON.



### 🗂️ Módulo 4: Motor de Migración Binaria (BLOB Migrator)

Este módulo se encarga del traspaso masivo de archivos pesados de almacenamiento: PDFs de informes médicos, documentos de identidad digitalizados y fotografías de enseres u ortopedias.

* **Flujo Operativo de Traspaso de Archivos:**
1. Acceda a la pestaña "Migración de Binarios".
2. El panel mostrará el marcador de **Archivos Pendientes**. El sistema calcula este número buscando los registros que tienen el semáforo lógico de control en estado no procesado (`RPQMigrationStatus = 0`).
3. Haga clic en el botón **"Procesar Lote Binario"**.
4. El backend ejecutará un **procesamiento por lotes (Batch Processing)** extrayendo los archivos en bloques cerrados de **100 en 100** para proteger la memoria RAM del servidor de aplicaciones.
5. **Análisis por Inferencia de Bits (Magic Bytes):** De forma interna, el motor analiza el archivo para deducir su extensión real evaluando sus primeros bytes (ej. Si arranca con `0x25504446` sabe que es un `.pdf` e inyecta la cabecera `application/pdf` en el destino de AM System).
6. **Descarga y Verificación:** En la tabla inferior de "Últimos Documentos Migrados", localice el archivo que desee verificar y pulse el botón **"Descargar"**. El backend reconstruirá el binario al vuelo extrayéndolo de SQL Server y forzará la descarga física en la carpeta de descargas de su ordenador local.



---

## 🛠️ 5. Tabla de Resolución de Errores Críticos (Troubleshooting)

| Excepción en Pantalla | Causa Probable | Acción Correctiva Obligatoria |
| --- | --- | --- |
| `The INSERT statement conflicted with the FOREIGN KEY constraint...` | Se ha roto el orden lineal. Se intentaron meter Familiares (`006`) sin haber migrado antes los Residentes (`005`). | Detenga el proceso. Asegúrese de ejecutar las fases en orden estricto de arriba a abajo y verifique que la Fase 005 tenga el indicador en verde. |
| `Cannot resolve the collation conflict between...` | Conflicto de alfabetos o codificaciones de texto en el servidor SQL Server entre la base de datos de origen y la de destino. | El sistema ya cuenta con protección nativa. Asegúrese de que sus scripts personalizados utilicen la instrucción `COLLATE DATABASE_DEFAULT` en las uniones de texto (`INNER JOIN`). |
| `Timeout expired. The timeout period elapsed prior to completion of the operation...` | El servidor SQL ha tardado demasiado en responder debido al peso excesivo de los archivos binarios transferidos. | Aumente el valor del parámetro `Timeout` en la interfaz gráfica a 600 segundos (10 minutos) para dar más margen al hilo de ejecución asíncrono. |

---

## 📊 6. Validación Técnica del Éxito Operativo

El usuario sabrá que una fase o lote ha finalizado con éxito absoluto cuando la interfaz gráfica ilumine el componente en **Verde Brillante** y limpie la consola inferior de alertas.

Esto garantiza que el servidor de .NET ha capturado la variable interna del motor SQL **`@@ROWCOUNT`** al cerrarse la transacción atómica, retornando un código de estado web standarizado `200 OK` con la siguiente estructura JSON capturada por Vue.js:

```json
{
  "filasAfectadas": 20865,
  "mensaje": "Traspaso completado con éxito"
}

Para comprobar físicamente el éxito de las inserciones complejas sin pasar por la interfaz web, el administrador de sistemas de la empresa puede abrir el *SQL Server Management Studio (SSMS)* y lanzar un recuento directo sobre la tabla intermedia de relaciones mediante la consulta:

SELECT COUNT(*) FROM [Nombre_Base_Datos_Destino].dbo.ResidenteFamiliar;

