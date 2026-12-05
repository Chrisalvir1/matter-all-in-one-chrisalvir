/** Derived from @matterbridge/core@3.11.6 dist/clusters/closure-dimension.d.ts; Apache-2.0. Import specifiers relocated by MIAO. See the native compatibility package NOTICE.md. */
import type { MaybePromise } from '@matter/general';
import { ClusterElement, ClusterModel } from '@matter/main/model';
import { ClusterType, type ClusterTyping } from '@matter/types/cluster';
import type { ClusterId } from '@matter/types/datatype';
import type { ThreeLevelAuto } from '@matter/types/globals';
export declare const ClosureDimensionDefinition: ClusterElement;
export declare const ClosureDimensionModel: ClusterModel;
export declare namespace ClosureDimension {
    interface FeatureEnum {
        readonly Positioning: 'Positioning';
        readonly MotionLatching: 'MotionLatching';
        readonly Unit: 'Unit';
        readonly Limitation: 'Limitation';
        readonly Speed: 'Speed';
        readonly Translation: 'Translation';
        readonly Rotation: 'Rotation';
        readonly Modulation: 'Modulation';
    }
    interface ClosureUnitEnum {
        readonly Millimeter: 0;
        readonly Degree: 1;
    }
    interface ModulationTypeEnum {
        readonly SlatsOrientation: 0;
        readonly SlatsOpenwork: 1;
        readonly StripesAlignment: 2;
        readonly Opacity: 3;
        readonly Ventilation: 4;
    }
    interface OverflowEnum {
        readonly NoOverflow: 0;
        readonly Inside: 1;
        readonly Outside: 2;
        readonly TopInside: 3;
        readonly TopOutside: 4;
        readonly BottomInside: 5;
        readonly BottomOutside: 6;
        readonly LeftInside: 7;
        readonly LeftOutside: 8;
        readonly RightInside: 9;
        readonly RightOutside: 10;
    }
    interface RotationAxisEnum {
        readonly Left: 0;
        readonly CenteredVertical: 1;
        readonly LeftAndRight: 2;
        readonly Right: 3;
        readonly Top: 4;
        readonly CenteredHorizontal: 5;
        readonly TopAndBottom: 6;
        readonly Bottom: 7;
        readonly LeftBarrier: 8;
        readonly LeftAndRightBarriers: 9;
        readonly RightBarrier: 10;
    }
    interface StepDirectionEnum {
        readonly Decrease: 0;
        readonly Increase: 1;
    }
    interface TranslationDirectionEnum {
        readonly Downward: 0;
        readonly Upward: 1;
        readonly VerticalMask: 2;
        readonly VerticalSymmetry: 3;
        readonly Leftward: 4;
        readonly Rightward: 5;
        readonly HorizontalMask: 6;
        readonly HorizontalSymmetry: 7;
        readonly Forward: 8;
        readonly Backward: 9;
        readonly DepthMask: 10;
        readonly DepthSymmetry: 11;
    }
    interface FeatureFlags {
        positioning?: boolean;
        motionLatching?: boolean;
        unit?: boolean;
        limitation?: boolean;
        speed?: boolean;
        translation?: boolean;
        rotation?: boolean;
        modulation?: boolean;
    }
    type Feature = FeatureEnum[keyof FeatureEnum];
    type Features = Feature;
    type ClosureUnit = ClosureUnitEnum[keyof ClosureUnitEnum];
    type ModulationType = ModulationTypeEnum[keyof ModulationTypeEnum];
    type Overflow = OverflowEnum[keyof OverflowEnum];
    type RotationAxis = RotationAxisEnum[keyof RotationAxisEnum];
    type StepDirection = StepDirectionEnum[keyof StepDirectionEnum];
    type TranslationDirection = TranslationDirectionEnum[keyof TranslationDirectionEnum];
    interface LatchControlModesBitmap {
        remoteLatching?: boolean;
        remoteUnlatching?: boolean;
    }
    interface DimensionState {
        position?: number | null;
        latch?: boolean | null;
        speed?: ThreeLevelAuto;
    }
    interface RangePercent100ths {
        min: number;
        max: number;
    }
    interface UnitRange {
        min: number;
        max: number;
    }
    interface SetTargetRequest {
        position?: number;
        latch?: boolean;
        speed?: ThreeLevelAuto;
    }
    interface StepRequest {
        direction: StepDirection;
        numberOfSteps: number;
        speed?: ThreeLevelAuto;
    }
    interface Attributes {
        currentState: DimensionState | null;
        targetState: DimensionState | null;
        resolution?: number;
        stepValue?: number;
        unit?: ClosureUnit;
        unitRange?: UnitRange | null;
        limitRange?: RangePercent100ths;
        translationDirection?: TranslationDirection;
        rotationAxis?: RotationAxis;
        overflow?: Overflow;
        modulationType?: ModulationType;
        latchControlModes?: LatchControlModesBitmap;
    }
    interface Commands {
        setTarget(request: SetTargetRequest): MaybePromise;
        step?(request: StepRequest): MaybePromise;
    }
    type Components = [{
        flags: {};
        attributes: Attributes;
        commands: Commands;
    }];
    interface Typing extends ClusterTyping {
        Attributes: ClosureDimension.Attributes;
        Commands: ClosureDimension.Commands;
        Features: ClosureDimension.Features;
        Components: ClosureDimension.Components;
    }
}
export declare const ClosureDimension: ClusterType.Concrete & {
    readonly id: ClusterId & 261;
    readonly name: 'ClosureDimension';
    readonly revision: 1;
    readonly schema: ClusterModel;
    readonly attributes: ClusterType.AttributeObjects<ClosureDimension.Attributes>;
    readonly commands: ClusterType.CommandObjects<ClosureDimension.Commands>;
    readonly events: ClusterType.EventObjects<Record<string, never>>;
    readonly features: ClusterType.Features<ClosureDimension.Features>;
    readonly Feature: ClosureDimension.FeatureEnum;
    readonly FeatureMap: new (value?: Partial<ClosureDimension.FeatureFlags> | number) => ClosureDimension.FeatureFlags;
    readonly ClosureUnit: ClosureDimension.ClosureUnitEnum;
    readonly ModulationType: ClosureDimension.ModulationTypeEnum;
    readonly Overflow: ClosureDimension.OverflowEnum;
    readonly RotationAxis: ClosureDimension.RotationAxisEnum;
    readonly StepDirection: ClosureDimension.StepDirectionEnum;
    readonly TranslationDirection: ClosureDimension.TranslationDirectionEnum;
    readonly LatchControlModes: new (value?: Partial<ClosureDimension.LatchControlModesBitmap> | number) => ClosureDimension.LatchControlModesBitmap;
    readonly DimensionState: new (value?: Partial<ClosureDimension.DimensionState>) => ClosureDimension.DimensionState;
    readonly RangePercent100ths: new (value?: Partial<ClosureDimension.RangePercent100ths>) => ClosureDimension.RangePercent100ths;
    readonly UnitRange: new (value?: Partial<ClosureDimension.UnitRange>) => ClosureDimension.UnitRange;
    readonly SetTargetRequest: new (value?: Partial<ClosureDimension.SetTargetRequest>) => ClosureDimension.SetTargetRequest;
    readonly StepRequest: new (value?: Partial<ClosureDimension.StepRequest>) => ClosureDimension.StepRequest;
    readonly Typing: ClosureDimension;
};
export interface ClosureDimension extends ClusterTyping {
    Attributes: ClosureDimension.Attributes;
    Commands: ClosureDimension.Commands;
    Features: ClosureDimension.Features;
    Components: ClosureDimension.Components;
}
