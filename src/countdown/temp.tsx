
export type TargetDate = string | null | Date | undefined;

export interface CountdownBreakdown {
    hours: number;
    minutes: number;
    seconds: number;
}

export interface CountdownResult extends CountdownBreakdown {
    isExpired: boolean;
    remainingMiliseconds: number;
}

export interface CountdownProps {
    targetDate: TargetDate;
    label?: string | undefined;
    onComplete?: (() => void) | undefined;
}

export interface UnitProps {
    label: string;
    value: number;
}


export function CountDown(
{
    targetDate,
    label = 'Offer ends in ',
    onComplete
}: CountdownProps
) {

}
