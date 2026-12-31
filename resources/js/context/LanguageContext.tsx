import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { Language, translations, TranslationStructure } from '../i18n/translations';

interface LanguageContextType {
    language: Language;
    setLanguage: (lang: Language) => void;
    toggleLanguage: () => void;
    t: TranslationStructure;
}

const STORAGE_KEY = 'monologue_lang';

const LanguageContext = createContext<LanguageContextType>({
    language: 'bn',
    setLanguage: () => {},
    toggleLanguage: () => {},
    t: translations.bn,
});

export const LanguageProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
    const [language, setLanguageState] = useState<Language>(() => {
        if (typeof window === 'undefined') return 'bn';
        try {
            const saved = localStorage.getItem(STORAGE_KEY);
            if (saved === 'en' || saved === 'bn') return saved;
        } catch (_) {}
        return 'bn';
    });

    useEffect(() => {
        document.documentElement.lang = language;
        try {
            localStorage.setItem(STORAGE_KEY, language);
        } catch (_) {}
    }, [language]);

    const setLanguage = useCallback((lang: Language) => {
        setLanguageState(lang);
    }, []);

    const toggleLanguage = useCallback(() => {
        setLanguageState((prev) => (prev === 'bn' ? 'en' : 'bn'));
    }, []);

    const value: LanguageContextType = {
        language,
        setLanguage,
        toggleLanguage,
        t: translations[language] || translations.bn,
    };

    return (
        <LanguageContext.Provider value={value}>
            {children}
        </LanguageContext.Provider>
    );
};

export const useLanguage = () => useContext(LanguageContext);
