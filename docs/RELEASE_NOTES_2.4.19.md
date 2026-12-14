## [2.4.19] — HomeKit, control de luces e inventario

- Michi conserva la capacidad de audio bidireccional al renovar la fuente Omni. El sensor de movimiento se publica desde el inicio para activar grabaciones.
- Govee conserva el tono cuando Casa envía la saturación por separado.
- HAP y Matter priorizan la interfaz LAN y respetan la selección manual.
- El inventario actualiza altas, bajas y direcciones IP desde Home Assistant.
- Las luces, interruptores y ventiladores vuelven a reflejar el estado comunicado por HA si contradice la orden tras 4,5 segundos. El registro marca la orden como `unconfirmed` sin repetirla.

