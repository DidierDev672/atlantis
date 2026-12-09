import type { TipoProceso } from './proceso-operativo'

export interface DescripcionPreset {
  id: string
  label: string
  text: string
}

export const DESCRIPCION_PRESETS_BY_TIPO: Record<
  TipoProceso,
  ReadonlyArray<DescripcionPreset>
> = {
  limpieza: [
    {
      id: 'limpieza-salida',
      label: 'Limpieza de salida',
      text: 'Retirar ropa de cama; limpiar baño y sanitarios; aspirar pisos y reponer amenities.',
    },
    {
      id: 'limpieza-estadia',
      label: 'Limpieza de estadía',
      text: 'Tender cama; cambiar toallas usadas; vaciar papeleras y repasar superficies.',
    },
    {
      id: 'limpieza-profunda',
      label: 'Desinfección profunda',
      text: 'Desinfectar superficies de alto contacto; limpiar vidrios y cortinas; ventilar habitación.',
    },
  ],
  lavanderia: [
    {
      id: 'lavanderia-sabanas',
      label: 'Lavado de sábanas',
      text: 'Clasificar lencería por color; aplicar ciclo de desinfección; secar y doblar sábanas.',
    },
    {
      id: 'lavanderia-toallas',
      label: 'Lavado de toallas',
      text: 'Separar toallas húmedas; ejecutar lavado a alta temperatura; verificar suavidad y aroma.',
    },
    {
      id: 'lavanderia-planchado',
      label: 'Planchado y entrega',
      text: 'Planchar mantelería y fundas; revisar manchas residuales; empacar y entregar a piso.',
    },
  ],
  mantenimiento: [
    {
      id: 'mantenimiento-ac',
      label: 'Aire acondicionado',
      text: 'Limpiar filtros de la unidad; revisar presión y drenaje; validar enfriamiento estable.',
    },
    {
      id: 'mantenimiento-electrico',
      label: 'Revisión eléctrica',
      text: 'Verificar breaker y tomacorrientes; reemplazar luminaria defectuosa; probar encendido.',
    },
    {
      id: 'mantenimiento-plomeria',
      label: 'Ajuste de plomería',
      text: 'Inspeccionar fugas en grifería y sifón; cambiar empaque o sello; comprobar presión de agua.',
    },
  ],
  dano_habitaciones: [
    {
      id: 'dano-hab-tv',
      label: 'Falla en televisor',
      text: 'Inspeccionar pantalla y conectores; probar encendido y control remoto; documentar daño.',
    },
    {
      id: 'dano-hab-mobiliario',
      label: 'Daño en mobiliario',
      text: 'Evaluar estructura o bisagras afectadas; asegurar piezas sueltas; estimar reparación.',
    },
    {
      id: 'dano-hab-cerradura',
      label: 'Afectación en cerradura',
      text: 'Revisar lector electrónico y manija; probar apertura con llave maestra; solicitar soporte.',
    },
  ],
  dano_lavanderia: [
    {
      id: 'dano-lav-secado',
      label: 'Rasgadura en secado',
      text: 'Retirar prendas afectadas del tambor; revisar bordes de secadora; registrar conteo y costo.',
    },
    {
      id: 'dano-lav-mancha',
      label: 'Mancha persistente',
      text: 'Aislar lencería manchada; aplicar pretratamiento especializado; evaluar recuperación o baja.',
    },
    {
      id: 'dano-lav-decoloracion',
      label: 'Decoloración en lavado',
      text: 'Detener ciclo de lavado; verificar dosificación de químicos; separar lotes comprometidos.',
    },
  ],
}
