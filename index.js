/**
 * dsh-blackboard Host entry.
 *
 * The Client half lives in ./client.js and is loaded by the DSH web module
 * table; it registers the board panel through the `main` and
 * `sidebar.panellist` slots.
 */
export { apply, inject, name } from './src/host/plugin.js'
