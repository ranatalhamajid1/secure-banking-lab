import { useEffect, useRef, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import Dialog from './Dialog';

const InactivityTimer = () => {
    const { user, logout } = useAuth();
    const [showWarning, setShowWarning] = useState(false);
    const [countdown, setCountdown] = useState(30);
    const timeoutRef = useRef(null);
    const countdownRef = useRef(null);

    // 5 minutes = 300,000 ms. We warn at 4m30s (270,000 ms).
    const IDLE_LIMIT = 5 * 60 * 1000;
    const WARNING_TIME = 30 * 1000;

    const resetTimer = () => {
        if (showWarning) return; // Do not reset if warning is showing

        if (timeoutRef.current) clearTimeout(timeoutRef.current);
        if (countdownRef.current) clearInterval(countdownRef.current);

        timeoutRef.current = setTimeout(() => {
            setShowWarning(true);
            setCountdown(30);
        }, IDLE_LIMIT - WARNING_TIME);
    };

    useEffect(() => {
        if (!user) return;

        // Events that reset the inactivity timer
        const events = ['mousemove', 'mousedown', 'keydown', 'touchstart', 'scroll'];
        
        events.forEach(event => {
            window.addEventListener(event, resetTimer);
        });

        resetTimer();

        return () => {
            events.forEach(event => {
                window.removeEventListener(event, resetTimer);
            });
            if (timeoutRef.current) clearTimeout(timeoutRef.current);
            if (countdownRef.current) clearInterval(countdownRef.current);
        };
    }, [user, showWarning]);

    useEffect(() => {
        if (showWarning) {
            countdownRef.current = setInterval(() => {
                setCountdown((prev) => {
                    if (prev <= 1) {
                        clearInterval(countdownRef.current);
                        setShowWarning(false);
                        logout();
                        return 0;
                    }
                    return prev - 1;
                });
            }, 1000);
        }

        return () => {
            if (countdownRef.current) clearInterval(countdownRef.current);
        };
    }, [showWarning, logout]);

    const handleStayLoggedIn = () => {
        setShowWarning(false);
        resetTimer();
    };

    if (!showWarning) return null;

    return (
        <Dialog title="Are you still there?" onClose={handleStayLoggedIn}>
            <p>Nothing has happened for a while. You will be logged out in <strong>{countdown}</strong> seconds.</p>
            <div className="row">
                <button type="button" className="btn" onClick={handleStayLoggedIn}>Stay logged in</button>
                <button type="button" className="btn plain" onClick={() => { setShowWarning(false); logout(); }}>Log out</button>
            </div>
        </Dialog>
    );
};

export default InactivityTimer;
