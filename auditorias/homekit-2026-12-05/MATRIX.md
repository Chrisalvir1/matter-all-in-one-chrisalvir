# HomeKit Bridge compatibility audit

Reference date 2026-12-05. Official GitHub latest stable identifies Home Assistant Core 2026.12.0, published 2026-12-02. Its HomeKit manifest pins HAP-python 5.2.0. Reviewed Python sources use tag 2026.12.0. [Stable release](https://github.com/home-assistant/core/releases/tag/2026.12.0) [Manifest](https://github.com/home-assistant/core/blob/2026.12.0/homeassistant/components/homekit/manifest.json)

## Provenance and scope

src/homekit.compat.ts previously described an automatic benefit from Matterbridge 3.9.3 and conflated export flags with Apple validation. Its original upstream HomeKit Bridge revision is not recorded in that file. Available local Git history is shallow, so the exact earlier derivation cannot be established from this checkout. Its constants are application-specific rather than a literal copy of the Python integration. Corrected documentation preserves historic flags and adds category evidence separately. No historical category or endpoint is rewritten.

This matrix records selected verified differences and retained behaviors. Apple documentation consulted lists a subset of Matter accessory categories and does not provide an exhaustive iOS 27 per-cluster conformance matrix. Existing RVC implementation and project physical evidence remain distinct from that document. [Apple category reference](https://support.apple.com/en-us/102135)

| Area | Stable HomeKit Bridge behavior | MIAO behavior / action | Identity impact and remaining validation |
|---|---|---|---|
| Security vacation state | armed_vacation maps to away current and target | Implemented equivalent HAP mapping and regression test | Same service, characteristics and identity |
| Security pending arming | HAP lacks pending current state | Preserve MIAO Argus target and confirmed-current handling | Existing tests retained |
| Security availability | HA unavailable/unknown handled separately | Retain MIAO availability handling | Physical controller display pending |
| Thermostat modes | Supported HA modes determine valid HAP modes | Existing climate mapping retained | Revalidate capability subsets before category changes |
| Presets and schedules | Many HA presets lack standard HAP controls | Retain representable controls and HA services | Do not invent characteristics |
| Fans | Speed/direction/oscillation follow HA capabilities | Preserve MIAO fan and Matter modes | Physical subsets pending |
| Vacuum | Official HAP uses switch with return-home/stop capability selection | Retain MIAO native Matter RVC | Converting existing RVC to switch changes semantics |
| Sensors | HA classes map to compatible services | Retain explicit device registry | Electrical/tariff limits remain separate |
| Cameras | HAP-python 5.2.0 adds Secure Video work | Preserve vendored HAP, HEVC, HKSV3, Talk | Python engine excluded, physical clips still require validation |
| Event classes | Classification requires source evidence | Preserve motion/classification distinction | Frame differences cannot establish animal/person/vehicle |
| Doorbell/PTZ | Exposure depends on source representation | Preserve existing profiles and HA control | Verify real source and controller |
| Optional services | Service topology contributes to identity/cache | Preserve service sets | Future removals require migration review |

Stable source comparisons use security, thermostat, fan and switch implementations. [Security](https://github.com/home-assistant/core/blob/2026.12.0/homeassistant/components/homekit/type_security_systems.py) [Thermostats](https://github.com/home-assistant/core/blob/2026.12.0/homeassistant/components/homekit/type_thermostats.py) [Fans](https://github.com/home-assistant/core/blob/2026.12.0/homeassistant/components/homekit/type_fans.py) [Vacuum switch](https://github.com/home-assistant/core/blob/2026.12.0/homeassistant/components/homekit/type_switches.py)

## HAP-python release evidence

Official v5.1.0 is dated 2026-11-04 with an empty release description. v5.2.0 is dated 2026-11-07 and identifies Secure Video, security, performance and typing work. These descriptions alone do not prove an individual fix applies to HAP-NodeJS. Native algorithm changes require source comparison and targeted regression tests. HA stable pins 5.2.0. MIAO retains its vendored implementation. [5.1.0](https://github.com/ikalchev/HAP-python/releases/tag/v5.1.0) [5.2.0](https://github.com/ikalchev/HAP-python/releases/tag/v5.2.0)

## Implemented changes

Added vacation alarm current/target mapping without commands or record mutation. Corrected compatibility-map provenance. Added getHomeKitCompatibilityEvidence with source, category documentation, controller-validation state and preserve-profile policy. Historic flags remain unchanged.

## Open evidence

Complete service/characteristic inventory for every MIAO profile, exact original derivation, physical iOS 27 validation, and exhaustive HAP-python security/performance comparison remain open. The parent task records isolated Node 26 test results.

## Verification recorded in this update

The parent isolated Linux validation passed typecheck and 649 current tests, including the alarm mapping and compatibility evidence cases. The inherited Antigravity baseline has 649 tests after removal of external-subsystem suites. This count alone does not demonstrate preservation of the earlier 781-case coverage. An old-to-new equivalence matrix remains necessary before claiming the original coverage requirement satisfied.

A targeted independent Node 26 Linux run recorded nine HAP alarm cases and two compatibility-evidence cases passing. Its combined device-registry invocation terminated with exit 0 before producing a per-file registry result, so that invocation is not treated as independent registry evidence.

## Reproducible export-profile inventory

Run the add-on build, then execute node scripts/generate-profile-audit.mjs from the add-on directory. It reads the registry, offered export profiles and HAP profile source. The generated artifact profiles.generated.json includes SHA-256 of every inspected source, 97 Matter registry/choice rows and 37 HAP profile rows (including the HAP camera choice). Registry fallbacks and explicit choices overlap; 97 is not a claim of 97 distinct Matter device types.

HA domain/device-class values and Matter required/optional cluster lists are extracted from the existing implementation. HAP categories come from the existing profile map. Services and characteristics are source references across conditional branches, so they are a union and cannot be treated as unconditional advertised requirements. Unresolved device types are null. Capability requirements that depend on runtime HA state remain explicit validation dependencies. Every row preserves historical identities and marks controller-specific validation pending.

coverage-transition.json maps the 18 removed external-subsystem test files from e6fa5ea to candidate HA/migration replacements. This is a review queue with equivalenceVerified=false. It identifies partial replacement and remaining browser/migration coverage rather than equating retired tests with passing modern tests.
