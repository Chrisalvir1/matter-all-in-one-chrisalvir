/** Bind backend commands on a new behavior class, never mutate upstream prototypes.
 * Backend failures propagate as Matter command failures. A callback must resolve
 * only after its backend accepted the command; this is not physical confirmation.
 */
export function bindNativeCommands(Base, handlers) {
  if (!handlers || !Object.keys(handlers).length)
    throw Error("Explicit command handlers required");
  class BackendBehavior extends Base {}
  for (const [command, handler] of Object.entries(handlers)) {
    if (
      typeof handler !== "function" ||
      typeof Base.prototype[command] !== "function" ||
      command === "constructor" ||
      command === "initialize"
    )
      throw Error("Unknown or invalid native command");
    Object.defineProperty(BackendBehavior.prototype, command, {
      configurable: false,
      value: async function (...args) {
        await handler({
          endpoint: this.endpoint,
          command,
          args,
          context: this.context,
        });
        return Base.prototype[command].apply(this, args);
      },
    });
  }
  return BackendBehavior;
}
