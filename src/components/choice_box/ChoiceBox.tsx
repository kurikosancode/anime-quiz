import type { CSSProperties, KeyboardEvent } from "react";
import styles from "./ChoiceBox.module.css";
import COLORS from "../../constants/colors";

export interface ChoiceBoxProps {
    text: string;
    isCorrect: boolean;
    initialColor: string;
    onPress: () => void;
    pressed: boolean;
}

function ChoiceBox({ text, isCorrect, initialColor, onPress, pressed }: ChoiceBoxProps) {
    const additionalStyle: CSSProperties = {
        backgroundColor: pressed ? (isCorrect ? COLORS.QUIZ_CORRECT_GREEN : COLORS.QUIZ_WRONG_RED) : initialColor,
        pointerEvents: pressed ? "none" : "auto",
        transform: pressed && !isCorrect ? "scaleY(0.9)" : "scaleY(1)",
        transition: "transform 0.15s ease, background-color 0.3s ease",
    };

    const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
        if (pressed) return;
        if (event.key === "Enter" || event.key === " ") {
            event.preventDefault();
            onPress();
        }
    };

    return (
        <div
            role="button"
            tabIndex={pressed ? -1 : 0}
            aria-pressed={pressed}
            onClick={onPress}
            onKeyDown={handleKeyDown}
            style={additionalStyle}
            className={styles.choiceBox}
        >
            {text}
        </div>
    );
}

export default ChoiceBox;
