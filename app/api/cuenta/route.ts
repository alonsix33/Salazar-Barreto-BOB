import { almanaque } from '@/lib/datos/almanaque'
import { responder } from '@/lib/servicios/ruta'
import { noEncontrado } from '@/lib/servicios/errores'

/** `GET /api/cuenta` · los datos de la cuenta conjunta, para la hoja de pago. */
export async function GET() {
  return responder(async () => {
    // De la foto del edificio, en caché: la cuenta casi nunca cambia, y cuando
    // cambia, la escritura en ConfiguracionEdificio tira la foto.
    const cuenta = (await almanaque()).cuenta
    if (!cuenta) throw noEncontrado('Todavía no están configurados los datos de la cuenta.')
    return {
      cuenta: { banco: cuenta.banco, numero: cuenta.numero, cci: cuenta.cci, titular: cuenta.titular },
      diaVencimiento: cuenta.diaVencimiento,
    }
  })
}
