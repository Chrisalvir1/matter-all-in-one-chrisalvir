# Auditoría de HomeKit e inventario sobre v2.4.18

Base cb61f7c. La revisión cubre las cuatro rutas reportadas. Los ensayos usan estados de HA simulados y servicios locales.

## Comedero de Michi

El controlador podía construirse sin MotionSensor y añadirlo después de publicar. La lectura también devolvía falso para movimiento local. Se registra el sensor antes del controlador para Omni, se conserva la detección local y se entregan los cambios de sensores vinculados. Las entidades event de movimiento producen un pulso de ocho segundos para eventos recientes. Una lectura de cámara sin atributos de movimiento ya no borra una detección. La renovación del vídeo conserva la capacidad de hablar confirmada por Omni. La prueba de una fuente de reserva no prueba que el altavoz físico acepte audio.

## Luces

En blanco, convertir tono y saturación cero a RGB y de vuelta pierde el tono. La siguiente escritura de saturación utilizaba cero grados, rojo. El escritor conserva la pareja original durante dos segundos en HAP y en Matter individual y compuesto. Se registran los controles HAP también cuando HA anuncia capacidades de color sin un color inicial.

## Emparejamiento

La selección automática podía incluir la interfaz hassio en Matter y descartar redes LAN válidas en HAP. Se unifica la interfaz elegida en el arranque nativo y se conserva la selección explícita. En instalaciones con varias LAN se debe comprobar la interfaz efectiva. El síntoma Conectando por sí solo no identifica la causa. No se modifican credenciales, fabrics ni almacenes.

## Inventario

La cola podía perder eventos recibidos durante una consulta y el navegador conectado no recibía aviso al finalizar. Las consultas se agrupan en ventanas de 500 ms y se procesa otro lote si llegan cambios. Las bajas conservan las identidades exportadas como no disponibles. Se muestran las IP comunicadas en atributos o en la URL de configuración del registro. Si HA no conoce el cambio de DHCP, la integración tampoco puede descubrirlo mediante estos eventos.

## Comprobación en la instalación

- Abrir Michi con voz y confirmar audio en el altavoz. Cerrar la vista y provocar movimiento para comprobar notificación y clip de Casa.
- Partir de blanco en Spot 1, elegir azul y verde y comparar con el color comunicado por HA.
- Cronometrar un alta nueva de cada protocolo y verificar que los accesorios existentes permanecen accesibles.
- Con la lista abierta, agregar y quitar una entidad de prueba y renovar una IP visible en HA.

## Seguimiento de encendido y apagado para 2.4.19

Matter podía descartar durante cuatro segundos la única respuesta contraria a una orden. Tras 4,5 segundos se vuelve a entregar a los consumidores el último estado de HA si contradice la orden. Una nueva orden de la misma entidad cancela la comprobación anterior. No se repiten órdenes físicas. Si HA también informa un valor incorrecto, hace falta contrastar la telemetría de la integración con el dispositivo.
