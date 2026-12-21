import React, { useEffect, useRef, useState } from 'react';

interface NumberInputProps extends Omit<React.InputHTMLAttributes<HTMLInputElement>, 'value' | 'onChange' | 'type' | 'min'> {
    value: number;
    onValueChange: (value: number) => void;
}

export const NumberInput: React.FC<NumberInputProps> = ({ value, onValueChange, readOnly, onFocus, onBlur, onMouseUp, maxLength = 6, ...rest }) => {
    const [text, setText] = useState(String(value));
    const focused = useRef(false);
    const justFocused = useRef(false);

    useEffect(() => {
        if (!focused.current) setText(String(value));
    }, [value]);

    return (
        <input
            {...rest}
            type="text"
            inputMode="numeric"
            pattern="[0-9]*"
            autoComplete="off"
            maxLength={maxLength}
            readOnly={readOnly}
            value={text}
            onFocus={e => {
                focused.current = true;
                if (!readOnly) {
                    justFocused.current = true;
                    e.currentTarget.select();
                }
                onFocus?.(e);
            }}
            onMouseUp={e => {
                if (justFocused.current) {
                    e.preventDefault();
                    justFocused.current = false;
                }
                onMouseUp?.(e);
            }}
            onChange={e => {
                const digits = e.target.value.replace(/\D/g, '').replace(/^0+(?=\d)/, '');
                setText(digits);
                onValueChange(digits === '' ? 0 : parseInt(digits, 10));
            }}
            onBlur={e => {
                focused.current = false;
                justFocused.current = false;
                if (text === '') setText('0');
                onBlur?.(e);
            }}
        />
    );
};
