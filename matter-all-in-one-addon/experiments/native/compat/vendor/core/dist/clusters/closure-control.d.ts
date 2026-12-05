/** Derived from @matterbridge/core@3.11.6 dist/clusters/closure-control.d.ts; Apache-2.0. Import specifiers relocated by MIAO. See the native compatibility package NOTICE.md. */
import type { MaybePromise } from '@matter/general';
import { ClusterElement, ClusterModel } from '@matter/main/model';
import { ClusterType, type ClusterTyping } from '@matter/types/cluster';
import type { ClusterId } from '@matter/types/datatype';
import type { ThreeLevelAuto } from '@matter/types/globals';
export declare const ClosureControlDefinition: ClusterElement;
export declare const ClosureControlModel: ClusterModel;
export declare namespace ClosureControl {
    interface FeatureEnum {
        readonly Positioning: 'Positioning';
        readonly MotionLatching: 'MotionLatching';
        readonly Instantaneous: 'Instantaneous';
        readonly Speed: 'Speed';
        readonly Ventilation: 'Ventilation';
        readonly Pedestrian: 'Pedestrian';
        readonly Calibration: 'Calibration';
        readonly Protection: 'Protection';
        readonly ManuallyOperable: 'ManuallyOperable';
    }
    interface ClosureErrorEnum {
        readonly PhysicallyBlocked: 0;
        readonly BlockedBySensor: 1;
        readonly TemperatureLimited: 2;
        readonly MaintenanceRequired: 3;
        readonly InternalInterference: 4;
    }
    interface CurrentPositionEnum {
        readonly FullyClosed: 0;
        readonly FullyOpened: 1;
        readonly PartiallyOpened: 2;
        readonly OpenedForPedestrian: 3;
        readonly OpenedForVentilation: 4;
        readonly OpenedAtSignature: 5;
    }
    interface MainStateEnum {
        readonly Stopped: 0;
        readonly Moving: 1;
        readonly WaitingForMotion: 2;
        readonly Error: 3;
        readonly Calibrating: 4;
        readonly Protected: 5;
        readonly Disengaged: 6;
        readonly SetupRequired: 7;
    }
    interface TargetPositionEnum {
        readonly MoveToFullyClosed: 0;
        readonly MoveToFullyOpen: 1;
        readonly MoveToPedestrianPosition: 2;
        readonly MoveToVentilationPosition: 3;
        readonly MoveToSignaturePosition: 4;
    }
    interface FeatureFlags {
        positioning?: boolean;
        motionLatching?: boolean;
        instantaneous?: boolean;
        speed?: boolean;
        ventilation?: boolean;
        pedestrian?: boolean;
        calibration?: boolean;
        protection?: boolean;
        manuallyOperable?: boolean;
    }
    type Feature = FeatureEnum[keyof FeatureEnum];
    type Features = Feature;
    type ClosureError = ClosureErrorEnum[keyof ClosureErrorEnum];
    type CurrentPosition = CurrentPositionEnum[keyof CurrentPositionEnum];
    type MainState = MainStateEnum[keyof MainStateEnum];
    type TargetPosition = TargetPositionEnum[keyof TargetPositionEnum];
    interface LatchControlModesBitmap {
        remoteLatching?: boolean;
        remoteUnlatching?: boolean;
    }
    interface OverallCurrentState {
        position?: CurrentPosition | null;
        latch?: boolean | null;
        speed?: ThreeLevelAuto;
        secureState: boolean | null;
    }
    interface OverallTargetState {
        position?: TargetPosition | null;
        latch?: boolean | null;
        speed?: ThreeLevelAuto;
    }
    interface MoveToRequest {
        position?: TargetPosition;
        latch?: boolean;
        speed?: ThreeLevelAuto;
    }
    interface OperationalErrorEvent {
        errorState: ClosureError[];
    }
    interface EngageStateChangedEvent {
        engageValue: boolean;
    }
    interface SecureStateChangedEvent {
        secureValue: boolean;
    }
    interface Attributes {
        countdownTime?: number | null;
        mainState: MainState;
        currentErrorList: ClosureError[];
        overallCurrentState: OverallCurrentState | null;
        overallTargetState: OverallTargetState | null;
        latchControlModes?: LatchControlModesBitmap;
    }
    interface Commands {
        moveTo(request: MoveToRequest): MaybePromise;
        stop?(): MaybePromise;
        calibrate?(): MaybePromise;
    }
    interface Events {
        operationalError: OperationalErrorEvent;
        movementCompleted?: Record<string, never>;
        engageStateChanged?: EngageStateChangedEvent;
        secureStateChanged: SecureStateChangedEvent;
    }
    type Components = [{
        flags: {};
        attributes: Attributes;
        commands: Commands;
        events: Events;
    }];
    interface Typing extends ClusterTyping {
        Attributes: ClosureControl.Attributes;
        Commands: ClosureControl.Commands;
        Events: ClosureControl.Events;
        Features: ClosureControl.Features;
        Components: ClosureControl.Components;
    }
}
export declare const ClosureControl: ClusterType.Concrete & {
    readonly id: ClusterId & 260;
    readonly name: 'ClosureControl';
    readonly revision: 1;
    readonly schema: ClusterModel;
    readonly attributes: ClusterType.AttributeObjects<ClosureControl.Attributes>;
    readonly commands: ClusterType.CommandObjects<ClosureControl.Commands>;
    readonly events: ClusterType.EventObjects<ClosureControl.Events>;
    readonly features: ClusterType.Features<ClosureControl.Features>;
    readonly Feature: ClosureControl.FeatureEnum;
    readonly FeatureMap: new (value?: Partial<ClosureControl.FeatureFlags> | number) => ClosureControl.FeatureFlags;
    readonly ClosureError: ClosureControl.ClosureErrorEnum;
    readonly CurrentPosition: ClosureControl.CurrentPositionEnum;
    readonly MainState: ClosureControl.MainStateEnum;
    readonly TargetPosition: ClosureControl.TargetPositionEnum;
    readonly LatchControlModes: new (value?: Partial<ClosureControl.LatchControlModesBitmap>) => ClosureControl.LatchControlModesBitmap;
    readonly OverallCurrentState: new (value?: Partial<ClosureControl.OverallCurrentState>) => ClosureControl.OverallCurrentState;
    readonly OverallTargetState: new (value?: Partial<ClosureControl.OverallTargetState>) => ClosureControl.OverallTargetState;
    readonly MoveToRequest: new (value?: Partial<ClosureControl.MoveToRequest>) => ClosureControl.MoveToRequest;
    readonly OperationalErrorEvent: new (value?: Partial<ClosureControl.OperationalErrorEvent>) => ClosureControl.OperationalErrorEvent;
    readonly EngageStateChangedEvent: new (value?: Partial<ClosureControl.EngageStateChangedEvent>) => ClosureControl.EngageStateChangedEvent;
    readonly SecureStateChangedEvent: new (value?: Partial<ClosureControl.SecureStateChangedEvent>) => ClosureControl.SecureStateChangedEvent;
    readonly Typing: ClosureControl;
};
export interface ClosureControl extends ClusterTyping {
    Attributes: ClosureControl.Attributes;
    Commands: ClosureControl.Commands;
    Events: ClosureControl.Events;
    Features: ClosureControl.Features;
    Components: ClosureControl.Components;
}
