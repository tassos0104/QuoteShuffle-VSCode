import React, { useState, useEffect, useRef } from "react";
import { Category, Quote, Folder, QUOTE_FONTS, QuoteFont } from "./types";
import { DEFAULT_CATEGORIES, DEFAULT_QUOTES } from "./defaultData";
import Sidebar from "./components/Sidebar";
import ShufflePlayer from "./components/ShufflePlayer";
import QuoteManager from "./components/QuoteManager";
import AdminPanel from "./components/AdminPanel";
import ImportExportModal from "./components/ImportExportModal";
import { Menu, X, Shuffle, BookOpen, Sparkles, BookMarked, FileJson, ShieldAlert, Search, ArrowRight, AlertTriangle, ChevronLeft, ChevronRight, Undo2 } from "lucide-react";
import SearchModal from "./components/SearchModal";
import SelectionFormattingToolbar from "./components/SelectionFormattingToolbar";
import { motion, AnimatePresence } from "motion/react";
import { supabase } from "./utils/supabaseClient";
import AuthScreen from "./components/AuthScreen";

export default function App() {
  const [isImportExportOpen, setIsImportExportOpen] = useState(false);
  
  // Supabase Session States
  const [session, setSession] = useState<any>(null);
  const [loadingSession, setLoadingSession] = useState(true);
  const [loadingData, setLoadingData] = useState(false);
  const dataLoadedRef = useRef(false);

  // Folders State
  const [folders, setFolders] = useState<Folder[]>([]);

  // State Initialization
  const [categories, setCategories] = useState<Category[]>([]);
  const [quotes, setQuotes] = useState<Quote[]>([]);

  const [activeCategoryId, setActiveCategoryId] = useState<string>("");

  const [addedQuotesHistory, setAddedQuotesHistory] = useState<{
    id: string;
    text: string;
    author: string;
    categoryId: string;
    categoryName?: string;
    originalFolderId?: string | null;
    originalFolderName?: string; // Preserve original folder name for accurate restore
    addedAt: number;
  }[]>([]);

  const [activeTab, setActiveTab] = useState<"player" | "manage" | "admin">("player");
  const [shuffleFavoritesOnly, setShuffleFavoritesOnly] = useState(false);
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState<boolean>(false);

  const toggleSidebar = () => {
    setIsSidebarCollapsed((prev) => {
      const newVal = !prev;
      try {
        localStorage.setItem("quote_shuffle_sidebar_collapsed", String(newVal));
      } catch (e) {}
      return newVal;
    });
  };

  // Search and Search-Slideshow Play States
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [activeSearchPlayList, setActiveSearchPlayList] = useState<Quote[] | null>(null);
  const [activeSearchQuery, setActiveSearchQuery] = useState("");
  const [initialQuoteId, setInitialQuoteId] = useState<string | null>(null);
  const [targetEditQuoteId, setTargetEditQuoteId] = useState<string | null>(null);

  const [selectedFontId, setSelectedFontId] = useState<string>(() => {
    return localStorage.getItem("quote_shuffle_font_id") || "playfair-display";
  });

  const [selectedGreekFontId, setSelectedGreekFontId] = useState<string>(() => {
    return localStorage.getItem("quote_shuffle_greek_font_id") || "gfs-didot";
  });

  const [zenTextWidth, setZenTextWidth] = useState<number>(() => {
    return Number(localStorage.getItem("quote_shuffle_zen_text_width")) || 85;
  });

  useEffect(() => {
    localStorage.setItem("quote_shuffle_zen_text_width", String(zenTextWidth));
  }, [zenTextWidth]);

  const [fonts, setFonts] = useState<QuoteFont[]>(() => {
    try {
      const stored = localStorage.getItem("quote_shuffle_custom_fonts");
      if (stored) {
        return JSON.parse(stored);
      }
    } catch (e) {
      console.error("Could not load custom fonts, using default.", e);
    }
    return QUOTE_FONTS;
  });

  const [favoriteFontIds, setFavoriteFontIds] = useState<string[]>(() => {
    try {
      const stored = localStorage.getItem("quote_shuffle_favorite_font_ids");
      if (stored) {
        return JSON.parse(stored);
      }
    } catch (e) {
      console.error("Could not load favorite fonts", e);
    }
    return [];
  });

  const handleToggleFavoriteFont = (id: string) => {
    setFavoriteFontIds((prev) => {
      const updated = prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id];
      try {
        localStorage.setItem("quote_shuffle_favorite_font_ids", JSON.stringify(updated));
      } catch (e) {
        console.warn("Could not save favorite fonts to localStorage", e);
      }
      return updated;
    });
  };

  const handleAddFont = (newFont: QuoteFont) => {
    setFonts((prev) => {
      const updated = [...prev, newFont];
      try {
        localStorage.setItem("quote_shuffle_custom_fonts", JSON.stringify(updated));
      } catch (e) {
        console.warn("Could not save fonts to localStorage:", e);
      }
      return updated;
    });
  };

  const handleDeleteFont = (id: string) => {
    // Keep a list of deleted fonts so next time we try to add it, we are reminded and asked to confirm.
    try {
      const stored = localStorage.getItem("quote_shuffle_deleted_font_ids");
      const currentDeleted: string[] = stored ? JSON.parse(stored) : [];
      if (!currentDeleted.includes(id)) {
        currentDeleted.push(id);
        localStorage.setItem("quote_shuffle_deleted_font_ids", JSON.stringify(currentDeleted));
      }
    } catch (e) {
      console.warn("Could not save deleted font tracking in handleDeleteFont:", e);
    }

    // Determine next font IDs *before* updating state
    let nextFontId = selectedFontId;
    let nextGreekFontId = selectedGreekFontId;

    if (selectedFontId === id) {
      const idx = fonts.findIndex((f) => f.id === id);
      if (idx !== -1) {
        const remaining = fonts.filter((f) => f.id !== id);
        if (remaining.length > 0) {
          const nextFont = remaining[Math.min(idx, remaining.length - 1)];
          nextFontId = nextFont.id;
        } else {
          nextFontId = "playfair-display";
        }
      }
    }

    if (selectedGreekFontId === id) {
      const greekFonts = fonts.filter((f) => f.supportsGreek);
      const idx = greekFonts.findIndex((f) => f.id === id);
      if (idx !== -1) {
        const remainingGreek = greekFonts.filter((f) => f.id !== id);
        if (remainingGreek.length > 0) {
          const nextGreekFont = remainingGreek[Math.min(idx, remainingGreek.length - 1)];
          nextGreekFontId = nextGreekFont.id;
        } else {
          nextGreekFontId = "gfs-didot";
        }
      }
    }

    setFonts((prev) => {
      const updated = prev.filter((f) => f.id !== id);
      try {
        localStorage.setItem("quote_shuffle_custom_fonts", JSON.stringify(updated));
      } catch (e) {
        console.warn("Could not save fonts to localStorage:", e);
      }
      return updated;
    });

    setFavoriteFontIds((prev) => {
      const updated = prev.filter((fId) => fId !== id);
      try {
        localStorage.setItem("quote_shuffle_favorite_font_ids", JSON.stringify(updated));
      } catch (e) {
        console.warn("Could not save favorite fonts to localStorage", e);
      }
      return updated;
    });

    setSelectedFontId(nextFontId);
    setSelectedGreekFontId(nextGreekFontId);
  };

  const handleResetFonts = () => {
    setFonts(QUOTE_FONTS);
    try {
      localStorage.removeItem("quote_shuffle_custom_fonts");
    } catch (e) {
      console.warn("Could not reset fonts in localStorage:", e);
    }
    setSelectedFontId("playfair-display");
    setSelectedGreekFontId("gfs-didot");
  };

  const [previewEn, setPreviewEn] = useState<string>(() => {
    return localStorage.getItem("quote_shuffle_preview_en") || "True wisdom comes to each of us when we realize how little we understand about life, ourselves, and the world around us.";
  });

  const [previewEl, setPreviewEl] = useState<string>(() => {
    return localStorage.getItem("quote_shuffle_preview_el") || "Η αληθινή σοφία έρχεται στον καθένα μας όταν συνειδητοποιήσουμε πόσο λίγο κατανοούμε τη ζωή, τον εαυτό μας και τον κόσμο γύρω μας.";
  });

  const handleUpdateQuoteText = (id: string, newText: string) => {
    if (id === "preview-en") {
      setPreviewEn(newText);
      localStorage.setItem("quote_shuffle_preview_en", newText);
    } else if (id === "preview-el") {
      setPreviewEl(newText);
      localStorage.setItem("quote_shuffle_preview_el", newText);
    } else {
      setQuotes((prevQuotes) => {
        const updated = prevQuotes.map((q) => (q.id === id ? { ...q, text: newText } : q));
        try {
          localStorage.setItem("quote_shuffle_quotes", JSON.stringify(updated));
        } catch (e) {
          console.warn("Could not save quotes to localStorage:", e);
        }
        return updated;
      });
      if (activeSearchPlayList) {
        setActiveSearchPlayList((prev) =>
          prev ? prev.map((q) => (q.id === id ? { ...q, text: newText } : q)) : null
        );
      }
    }
  };

  // Load selected Google font dynamically and save choice
  useEffect(() => {
    try {
      localStorage.setItem("quote_shuffle_font_id", selectedFontId);
    } catch (e) {
      console.warn("Could not save font setting to localStorage:", e);
    }

    const selectedFont = fonts.find((f) => f.id === selectedFontId);
    if (selectedFont) {
      const fontLinkId = `google-font-${selectedFont.id}`;
      if (!document.getElementById(fontLinkId)) {
        const link = document.createElement("link");
        link.id = fontLinkId;
        link.rel = "stylesheet";
        const encodedFamily = encodeURIComponent(selectedFont.family);
        link.href = `https://fonts.googleapis.com/css2?family=${encodedFamily}&display=swap`;
        document.head.appendChild(link);
      }
    }
  }, [selectedFontId, fonts]);

  // Load selected Greek Google font dynamically and save choice
  useEffect(() => {
    try {
      localStorage.setItem("quote_shuffle_greek_font_id", selectedGreekFontId);
    } catch (e) {
      console.warn("Could not save Greek font setting to localStorage:", e);
    }

    const selectedFont = fonts.find((f) => f.id === selectedGreekFontId);
    if (selectedFont) {
      const fontLinkId = `google-font-${selectedFont.id}`;
      if (!document.getElementById(fontLinkId)) {
        const link = document.createElement("link");
        link.id = fontLinkId;
        link.rel = "stylesheet";
        const encodedFamily = encodeURIComponent(selectedFont.family);
        link.href = `https://fonts.googleapis.com/css2?family=${encodedFamily}&display=swap`;
        document.head.appendChild(link);
      }
    }
  }, [selectedGreekFontId, fonts]);


  // Supabase Auth and Data Synchronization Hooks
  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session);
      setLoadingSession(false);
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      setSession(session);
      setLoadingSession(false);
    });

    return () => subscription.unsubscribe();
  }, []);

  const seedDefaultData = async (userId: string) => {
    try {
      // 1. Insert default folders
      const defaultFolders = [
        { id: "forex", user_id: userId, name: "FOREX" },
        { id: "bible", user_id: userId, name: "BIBLE" },
      ];
      await supabase.from("folders").insert(defaultFolders);

      // 2. Insert default categories
      const dbCategories = DEFAULT_CATEGORIES.map(c => ({
        id: c.id,
        user_id: userId,
        name: c.name,
        folder_id: c.folderId || "forex",
        is_shufflable: c.isShufflable,
        is_custom: c.isCustom ?? false,
      }));
      await supabase.from("categories").insert(dbCategories);

      // 3. Insert default quotes
      const dbQuotes = DEFAULT_QUOTES.map(q => ({
        id: q.id,
        user_id: userId,
        category_id: q.categoryId,
        text: q.text,
        author: q.author,
        rating: q.rating || null,
        is_active: q.isActive ?? true,
        font_size: q.fontSize || null,
        created_at: new Date(q.createdAt).toISOString(),
      }));
      await supabase.from("quotes").insert(dbQuotes);

      // 4. Create default settings
      const defaultSettings = {
        user_id: userId,
        selected_font_id: "playfair-display",
        selected_greek_font_id: "gfs-didot",
        zen_text_width: 85,
        is_sidebar_collapsed: false,
        favorite_font_ids: [],
        custom_fonts: QUOTE_FONTS,
        deleted_font_ids: [],
        preview_en: "True wisdom comes to each of us when we realize how little we understand about life, ourselves, and the world around us.",
        preview_el: "Η αληθινή σοφία έρχεται στον καθένα μας όταν συνειδητοποιήσουμε πόσο λίγο κατανοούμε τη ζωή, τον εαυτό μας και τον κόσμο γύρω μας.",
        zen_bg_color: "#ffffff",
        saved_gradients: DEFAULT_SAVED_GRADIENTS,
        randomize_font_mode: "none",
        alternating_folders: true,
        deleted_fonts_metadata: [],
        multilingual_font_ids: [],
        preview_font_size: 22,
      };
      await supabase.from("user_settings").insert(defaultSettings);

      setFolders(defaultFolders.map(f => ({ id: f.id, name: f.name })));
      setCategories(DEFAULT_CATEGORIES);
      setQuotes(DEFAULT_QUOTES);
      if (DEFAULT_CATEGORIES.length > 0) {
        setActiveCategoryId(DEFAULT_CATEGORIES[0].id);
      }
    } catch (err) {
      console.error("Error seeding default data:", err);
    }
  };

  useEffect(() => {
    if (!session?.user) return;

    const fetchAllData = async () => {
      setLoadingData(true);
      try {
        const userId = session.user.id;

        const { data: dbFolders, error: foldersError } = await supabase
          .from("folders")
          .select("*")
          .order("created_at", { ascending: true });

        const { data: dbCategories, error: catError } = await supabase
          .from("categories")
          .select("*")
          .order("created_at", { ascending: true });

        const { data: dbQuotes, error: quotesError } = await supabase
          .from("quotes")
          .select("*")
          .order("created_at", { ascending: false });

        const { data: dbSettings } = await supabase
          .from("user_settings")
          .select("*")
          .eq("user_id", userId)
          .maybeSingle();

        if (foldersError || catError || quotesError) {
          console.error("Error fetching data:", { foldersError, catError, quotesError });
        }

        if (!dbFolders || dbFolders.length === 0) {
          await seedDefaultData(userId);
          return;
        }

        setFolders(dbFolders.map(f => ({ id: f.id, name: f.name })));
        setCategories(dbCategories.map(c => ({
          id: c.id,
          name: c.name,
          folderId: c.folder_id,
          isCustom: c.is_custom,
          isShufflable: c.is_shufflable
        })));
        setQuotes(dbQuotes.map(q => ({
          id: q.id,
          categoryId: q.category_id,
          text: q.text,
          author: q.author,
          createdAt: new Date(q.created_at).getTime(),
          rating: q.rating,
          isActive: q.is_active,
          fontSize: q.font_size
        })));

        if (dbCategories && dbCategories.length > 0) {
          setActiveCategoryId(dbCategories[0].id);
        }

        if (dbSettings) {
          if (dbSettings.selected_font_id) setSelectedFontId(dbSettings.selected_font_id);
          if (dbSettings.selected_greek_font_id) setSelectedGreekFontId(dbSettings.selected_greek_font_id);
          if (dbSettings.zen_text_width) setZenTextWidth(dbSettings.zen_text_width);
          if (dbSettings.is_sidebar_collapsed !== undefined) setIsSidebarCollapsed(dbSettings.is_sidebar_collapsed);
          if (dbSettings.favorite_font_ids) setFavoriteFontIds(dbSettings.favorite_font_ids);
          if (dbSettings.custom_fonts) setFonts(dbSettings.custom_fonts);
          if (dbSettings.preview_en) setPreviewEn(dbSettings.preview_en);
          if (dbSettings.preview_el) setPreviewEl(dbSettings.preview_el);
          // New settings
          if (dbSettings.zen_bg_color) setZenBgColor(dbSettings.zen_bg_color);
          if (dbSettings.saved_gradients && dbSettings.saved_gradients.length > 0) setSavedGradients(dbSettings.saved_gradients);
          if (dbSettings.randomize_font_mode) setRandomizeFontMode(dbSettings.randomize_font_mode);
          if (dbSettings.alternating_folders !== undefined) setAlternatingFolders(dbSettings.alternating_folders);
          if (dbSettings.deleted_font_ids) setDeletedFontIds(dbSettings.deleted_font_ids);
          if (dbSettings.deleted_fonts_metadata) setDeletedFontsMetadata(dbSettings.deleted_fonts_metadata);
          if (dbSettings.multilingual_font_ids) setMultilingualFontIds(dbSettings.multilingual_font_ids);
          if (dbSettings.preview_font_size) setPreviewFontSize(dbSettings.preview_font_size);
if (dbSettings.added_history) setAddedQuotesHistory(dbSettings.added_history);
        }
      } catch (err) {
        console.error("Error loading data from Supabase:", err);
      } finally {
        dataLoadedRef.current = true;
        setLoadingData(false);
      }
    };

    fetchAllData();
  }, [session]);

  const updateSettingsOnSupabase = async (updates: any) => {
    if (!session?.user) return;
    try {
      await supabase
        .from("user_settings")
        .upsert({ user_id: session.user.id, ...updates });
    } catch (err) {
      console.error("Failed to sync settings to Supabase:", err);
    }
  };

  useEffect(() => {
    if (!session?.user) return;
    updateSettingsOnSupabase({ selected_font_id: selectedFontId });
  }, [selectedFontId, session]);

  useEffect(() => {
    if (!session?.user) return;
    updateSettingsOnSupabase({ selected_greek_font_id: selectedGreekFontId });
  }, [selectedGreekFontId, session]);

  useEffect(() => {
    if (!session?.user) return;
    updateSettingsOnSupabase({ zen_text_width: zenTextWidth });
  }, [zenTextWidth, session]);

  useEffect(() => {
    if (!session?.user) return;
    updateSettingsOnSupabase({ is_sidebar_collapsed: isSidebarCollapsed });
  }, [isSidebarCollapsed, session]);

  useEffect(() => {
    if (!session?.user) return;
    updateSettingsOnSupabase({ favorite_font_ids: favoriteFontIds });
  }, [favoriteFontIds, session]);

  useEffect(() => {
    if (!session?.user) return;
    updateSettingsOnSupabase({ custom_fonts: fonts });
  }, [fonts, session]);

  useEffect(() => {
    if (!session?.user) return;
    updateSettingsOnSupabase({ preview_en: previewEn });
  }, [previewEn, session]);

  useEffect(() => {
    if (!session?.user) return;
    updateSettingsOnSupabase({ preview_el: previewEl });
  }, [previewEl, session]);

  // ── New per-user settings ──────────────────────────────────────────────────
  const DEFAULT_SAVED_GRADIENTS = [
    { name: "Olive Gold", color1: "#554023", color2: "#c99846", angle: 135, textColor: "white" as const },
    { name: "Twilight Aura", color1: "#1e1b4b", color2: "#4c1d95", angle: 135, textColor: "white" as const },
    { name: "Deep Forest", color1: "#064e3b", color2: "#15803d", angle: 135, textColor: "white" as const },
    { name: "Cosmic Nebula", color1: "#311042", color2: "#831843", angle: 135, textColor: "white" as const },
    { name: "Sunset Horizon", color1: "#fdba74", color2: "#f97316", color3: "#b91c1c", angle: 135, textColor: "white" as const },
    { name: "Cotton Candy", color1: "#fbcfe8", color2: "#f5d0fe", color3: "#e0f2fe", angle: 135, textColor: "black" as const },
    { name: "Ocean Breeze", color1: "#1e3a8a", color2: "#0d9488", angle: 135, textColor: "white" as const },
  ];

  const [zenBgColor, setZenBgColor] = useState<string>("#ffffff");
  const [savedGradients, setSavedGradients] = useState<{name: string; color1: string; color2: string; color3?: string; angle?: number; textColor?: "black" | "white";}[]>(DEFAULT_SAVED_GRADIENTS);
  const [randomizeFontMode, setRandomizeFontMode] = useState<'none' | 'all' | 'favorites'>('none');
  const [alternatingFolders, setAlternatingFolders] = useState<boolean>(true);
  const [deletedFontIds, setDeletedFontIds] = useState<string[]>([]);
  const [deletedFontsMetadata, setDeletedFontsMetadata] = useState<any[]>([]);
  const [multilingualFontIds, setMultilingualFontIds] = useState<string[]>([]);
  const [previewFontSize, setPreviewFontSize] = useState<number>(22);

  useEffect(() => {
    if (!session?.user) return;
    updateSettingsOnSupabase({ zen_bg_color: zenBgColor });
  }, [zenBgColor, session]);

  useEffect(() => {
    if (!session?.user) return;
    updateSettingsOnSupabase({ saved_gradients: savedGradients });
  }, [savedGradients, session]);

  useEffect(() => {
    if (!session?.user) return;
    updateSettingsOnSupabase({ randomize_font_mode: randomizeFontMode });
  }, [randomizeFontMode, session]);

  useEffect(() => {
    if (!session?.user) return;
    updateSettingsOnSupabase({ alternating_folders: alternatingFolders });
  }, [alternatingFolders, session]);

  useEffect(() => {
    if (!session?.user) return;
    updateSettingsOnSupabase({ deleted_font_ids: deletedFontIds, deleted_fonts_metadata: deletedFontsMetadata });
  }, [deletedFontIds, deletedFontsMetadata, session]);

  useEffect(() => {
    if (!session?.user) return;
    updateSettingsOnSupabase({ multilingual_font_ids: multilingualFontIds });
  }, [multilingualFontIds, session]);

  useEffect(() => {
    if (!session?.user) return;
    updateSettingsOnSupabase({ preview_font_size: previewFontSize });
  }, [previewFontSize, session]);

  useEffect(() => {
    if (!session?.user) return;
    if (!dataLoadedRef.current) return; // Avoid overwriting DB with initial empty state before load completes
    updateSettingsOnSupabase({ added_history: addedQuotesHistory });
  }, [addedQuotesHistory, session]);
  // ─────────────────────────────────────────────────────────────────────────

  const syncFoldersToSupabase = async (newFolders: Folder[], userId: string) => {
    try {
      const dbFolders = newFolders.map(f => ({
        id: f.id,
        user_id: userId,
        name: f.name,
      }));
      await supabase.from("folders").delete().eq("user_id", userId);
      if (dbFolders.length > 0) {
        await supabase.from("folders").insert(dbFolders);
      }
    } catch (err) {
      console.error("Failed to sync folders list to Supabase:", err);
    }
  };

  const syncCategoriesToSupabase = async (newCategories: Category[], userId: string) => {
    try {
      const dbCategories = newCategories.map(c => ({
        id: c.id,
        user_id: userId,
        name: c.name,
        folder_id: c.folderId || "forex",
        is_shufflable: c.isShufflable,
        is_custom: c.isCustom ?? true,
      }));
      await supabase.from("categories").delete().eq("user_id", userId);
      if (dbCategories.length > 0) {
        await supabase.from("categories").insert(dbCategories);
      }
    } catch (err) {
      console.error("Failed to sync categories list to Supabase:", err);
    }
  };

  const syncQuotesToSupabase = async (newQuotes: Quote[], userId: string) => {
    try {
      const dbQuotes = newQuotes.map(q => ({
        id: q.id,
        user_id: userId,
        category_id: q.categoryId,
        text: q.text,
        author: q.author,
        rating: q.rating || null,
        is_active: q.isActive ?? true,
        font_size: q.fontSize || null,
        created_at: new Date(q.createdAt || Date.now()).toISOString(),
      }));
      await supabase.from("quotes").delete().eq("user_id", userId);
      if (dbQuotes.length > 0) {
        await supabase.from("quotes").insert(dbQuotes);
      }
    } catch (err) {
      console.error("Failed to sync quotes list to Supabase:", err);
    }
  };

  // Handlers for Folders
  const handleAddFolder = async (name: string) => {
    const newFolder: Folder = {
      id: `folder-${Date.now()}`,
      name,
      isCustom: true,
    };
    setFolders((prev) => [...prev, newFolder]);
    if (session?.user) {
      await supabase.from("folders").insert({
        id: newFolder.id,
        user_id: session.user.id,
        name: newFolder.name,
      });
    }
  };

  const handleDeleteFolder = async (folderId: string) => {
    // Capture snapshots BEFORE deletion for undo
    const prevQuotesCopy = JSON.parse(JSON.stringify(quotes));
    const prevCategoriesCopy = JSON.parse(JSON.stringify(categories));
    const prevFoldersCopy = JSON.parse(JSON.stringify(folders));
    const prevHistoryCopy = JSON.parse(JSON.stringify(addedQuotesHistory));
    const folderName = folders.find((f) => f.id === folderId)?.name;

    const deletedCatIds = categories.filter((c) => c.folderId === folderId).map((c) => c.id);

    // Backfill originalFolderId and originalFolderName into history for any entries tied to this folder
    if (folderName) {
      setAddedQuotesHistory((prev) => {
        const updated = prev.map((h) => {
          const belongsToFolder = h.originalFolderId === folderId || deletedCatIds.includes(h.categoryId);
          if (!belongsToFolder) return h;
          return {
            ...h,
            originalFolderId: h.originalFolderId ?? folderId,
            originalFolderName: h.originalFolderName ?? folderName,
          };
        });
        try {
          localStorage.setItem("quote_shuffle_added_history", JSON.stringify(updated));
        } catch (e) {
          console.warn("Could not persist backfilled added history to localStorage", e);
        }
        return updated;
      });
    }

    setFolders((prev) => prev.filter((f) => f.id !== folderId));
    setCategories((prev) => prev.filter((c) => c.folderId !== folderId));
    setQuotes((prev) => prev.filter((q) => !deletedCatIds.includes(q.categoryId)));

    if (session?.user) {
      await supabase.from("folders").delete().eq("id", folderId);
    }

    if (deletedCatIds.includes(activeCategoryId)) {
      const remaining = categories.filter((c) => c.folderId !== folderId);
      if (remaining.length > 0) {
        setActiveCategoryId(remaining[0].id);
      } else {
        setActiveCategoryId("");
      }
    }

    setLastAction({
      type: "delete",
      prevQuotes: prevQuotesCopy,
      prevCategories: prevCategoriesCopy,
      prevFolders: prevFoldersCopy,
      prevHistory: prevHistoryCopy,
      persistUntilNewQuote: true,
      message: `Deleted folder "${folderName || "Unknown"}" and all its contents. Undo available until you add a new quote.`
    });
  };

  const handleUpdateFolder = async (id: string, name: string) => {
    setFolders((prev) =>
      prev.map((f) => (f.id === id ? { ...f, name } : f))
    );
    if (session?.user) {
      await supabase.from("folders").update({ name }).eq("id", id);
    }
  };

  // Handlers for Categories
  const handleAddCategory = async (name: string, folderId?: string) => {
    const newCategory: Category = {
      id: `cat-${Date.now()}`,
      name,
      folderId: folderId || "forex",
      isCustom: true,
      isShufflable: true,
    };
    setCategories((prev) => [...prev, newCategory]);
    setActiveCategoryId(newCategory.id);
    if (session?.user) {
      await supabase.from("categories").insert({
        id: newCategory.id,
        user_id: session.user.id,
        name: newCategory.name,
        folder_id: newCategory.folderId,
        is_shufflable: newCategory.isShufflable,
        is_custom: newCategory.isCustom,
      });
    }
  };

  const handleDeleteCategory = async (id: string) => {
    const prevQuotesCopy = JSON.parse(JSON.stringify(quotes));
    const prevCategoriesCopy = JSON.parse(JSON.stringify(categories));
    const prevHistoryCopy = JSON.parse(JSON.stringify(addedQuotesHistory));
    const catName = categories.find((c) => c.id === id)?.name;

    setCategories((prev) => prev.filter((cat) => cat.id !== id));
    setQuotes((prev) => prev.filter((quote) => quote.categoryId !== id));

    if (session?.user) {
      await supabase.from("categories").delete().eq("id", id);
    }

    if (activeCategoryId === id) {
      const remaining = categories.filter((cat) => cat.id !== id);
      if (remaining.length > 0) {
        setActiveCategoryId(remaining[0].id);
      } else {
        setActiveCategoryId("");
      }
    }

    setLastAction({
      type: "delete",
      prevQuotes: prevQuotesCopy,
      prevCategories: prevCategoriesCopy,
      prevHistory: prevHistoryCopy,
      persistUntilNewQuote: true,
      message: `Deleted category "${catName || "Unknown"}" and its quotes. Undo available until you add a new quote.`
    });
  };

  const handleToggleShuffle = async (id: string) => {
    const target = categories.find(c => c.id === id);
    if (!target) return;
    const nextVal = !target.isShufflable;
    setCategories((prev) =>
      prev.map((cat) =>
        cat.id === id ? { ...cat, isShufflable: nextVal } : cat
      )
    );
    if (session?.user) {
      await supabase.from("categories").update({ is_shufflable: nextVal }).eq("id", id);
    }
  };

  const handleToggleAllShuffle = async (enable: boolean) => {
    setCategories((prev) =>
      prev.map((cat) => ({ ...cat, isShufflable: enable }))
    );
    if (session?.user) {
      await supabase.from("categories").update({ is_shufflable: enable }).eq("user_id", session.user.id);
    }
  };

  const handleToggleFolderShuffle = async (folderId: string, enable: boolean) => {
    setCategories((prev) =>
      prev.map((cat) => (cat.folderId === folderId ? { ...cat, isShufflable: enable } : cat))
    );
    if (session?.user) {
      await supabase.from("categories").update({ is_shufflable: enable }).eq("folder_id", folderId);
    }
  };

  const handlePlayOnlyFolder = async (folderId: string) => {
    setCategories((prev) =>
      prev.map((cat) => ({
        ...cat,
        isShufflable: cat.folderId === folderId,
      }))
    );
    if (session?.user) {
      await supabase.from("categories").update({ is_shufflable: false }).eq("user_id", session.user.id);
      await supabase.from("categories").update({ is_shufflable: true }).eq("folder_id", folderId);
    }
  };

  const handlePlayOnlyCategory = async (categoryId: string) => {
    setCategories((prev) =>
      prev.map((cat) => ({
        ...cat,
        isShufflable: cat.id === categoryId,
      }))
    );
    if (session?.user) {
      await supabase.from("categories").update({ is_shufflable: false }).eq("user_id", session.user.id);
      await supabase.from("categories").update({ is_shufflable: true }).eq("id", categoryId);
    }
  };

  const handleUpdateCategory = async (id: string, name: string, folderId?: string) => {
    setCategories((prev) =>
      prev.map((cat) => (cat.id === id ? { ...cat, name, folderId: folderId ?? cat.folderId } : cat))
    );
    if (session?.user) {
      await supabase.from("categories").update({ name, folder_id: folderId ?? "forex" }).eq("id", id);
    }
  };

  // Drag and drop bulk move quotes confirmation
  const [pendingMove, setPendingMove] = useState<{
    quoteIds: string[];
    sourceCategoryId: string;
    targetCategoryId: string;
  } | null>(null);

  const [moveQuoteIds, setMoveQuoteIds] = useState<string[]>([]);
  const [moveFontSizeLevel, setMoveFontSizeLevel] = useState<number>(5);
  const [moveModalFilter, setMoveModalFilter] = useState<"all" | "unique" | "new">("all");
  const [dragActionMode, setDragActionMode] = useState<"move" | "copy">("move");

  const [lastAction, setLastAction] = useState<{
    type: "move" | "copy" | "delete";
    prevQuotes: Quote[];
    prevCategories: Category[];
    prevFolders?: Folder[];
    prevHistory: { id: string; text: string; author: string; categoryId: string; categoryName?: string; originalFolderId?: string | null; addedAt: number }[];
    persistUntilNewQuote?: boolean;
    message: string;
  } | null>(null);

  useEffect(() => {
    if (lastAction && !lastAction.persistUntilNewQuote) {
      const timer = setTimeout(() => {
        setLastAction(null);
      }, 10000); // 10 seconds auto-dismiss (only for non-delete actions)
      return () => clearTimeout(timer);
    }
  }, [lastAction]);


  const handleInitiateMoveQuotes = (quoteIds: string[], sourceCategoryId: string, targetCategoryId: string) => {
    setPendingMove({ quoteIds, sourceCategoryId, targetCategoryId });
    setMoveQuoteIds(quoteIds);
    setMoveModalFilter("all");
    setMoveFontSizeLevel(5);
    setDragActionMode("move");
  };

  const handleUpdateCategoryFolder = (categoryId: string, folderId: string) => {
    setCategories((prev) =>
      prev.map((cat) => (cat.id === categoryId ? { ...cat, folderId } : cat))
    );
  };

  // Helper to check if a quote text already exists and where relative to the move target
  const checkMoveQuoteExistence = (parsedText: string, currentQuoteId: string) => {
    const clean = (str: string) => {
      return str
        .toLowerCase()
        .replace(/["'“”‘’]/g, "") // remove quotes
        .replace(/[\s\p{P}]/gu, "") // remove all whitespace and punctuation
        .trim();
    };

    const parsedClean = clean(parsedText);
    if (!parsedClean) return { status: "new" as const };

    // Check if there is another quote in the target category with the same text
    const matchInTarget = quotes.find(
      (existing) =>
        existing.categoryId === pendingMove?.targetCategoryId &&
        existing.id !== currentQuoteId &&
        clean(existing.text) === parsedClean
    );
    if (matchInTarget) {
      return { status: "same_category" as const, matchedQuote: matchInTarget };
    }

    // Is it in any OTHER category besides source and target?
    const matchInOther = quotes.find(
      (existing) =>
        existing.categoryId !== pendingMove?.targetCategoryId &&
        existing.categoryId !== pendingMove?.sourceCategoryId &&
        existing.id !== currentQuoteId &&
        clean(existing.text) === parsedClean
    );
    if (matchInOther) {
      const otherCat = categories.find((c) => c.id === matchInOther.categoryId);
      return { status: "other_category" as const, matchedQuote: matchInOther, otherCategoryName: otherCat?.name || "Another Category" };
    }

    return { status: "new" as const };
  };

  const getBulkFontSizeClass = (level: number) => {
    switch (level) {
      case 1: return "text-sm md:text-base";
      case 2: return "text-base md:text-lg";
      case 3: return "text-lg md:text-xl";
      case 4: return "text-xl md:text-2xl";
      case 5: return "text-2xl md:text-3xl";
      case 6: return "text-3xl md:text-4xl";
      case 7: return "text-4xl md:text-5xl";
      case 8: return "text-5xl md:text-6xl font-medium";
      default: return "text-2xl md:text-3xl";
    }
  };

  // Computed values for Move Quotes modal
  const sourceCategory = pendingMove
    ? (pendingMove.sourceCategoryId === "history"
        ? { id: "history", name: "Added History" }
        : categories.find(c => c.id === pendingMove.sourceCategoryId))
    : null;
  const targetCategory = pendingMove ? categories.find(c => c.id === pendingMove.targetCategoryId) : null;

  const draggedQuotes = pendingMove ? quotes.filter(q => pendingMove.quoteIds.includes(q.id)) : [];
  const activeMoveQuotes = pendingMove ? quotes.filter(q => moveQuoteIds.includes(q.id)) : [];

  const moveDuplicates = activeMoveQuotes.filter(q => {
    const status = checkMoveQuoteExistence(q.text, q.id).status;
    return status === "same_category";
  });

  const moveUniques = activeMoveQuotes.filter(q => {
    const status = checkMoveQuoteExistence(q.text, q.id).status;
    return status !== "same_category";
  });

  const moveNews = activeMoveQuotes.filter(q => {
    const status = checkMoveQuoteExistence(q.text, q.id).status;
    return status === "new";
  });

  const visibleMovedQuotes =
    moveModalFilter === "unique" ? moveUniques :
    moveModalFilter === "new" ? moveNews :
    activeMoveQuotes;

  const handleExecuteMove = (onlyMoveUnique: boolean) => {
    if (!pendingMove) return;
    const { targetCategoryId } = pendingMove;
    const quotesToProcess = onlyMoveUnique ? moveUniques : activeMoveQuotes;

    const prevQuotesCopy = JSON.parse(JSON.stringify(quotes));
    const prevCategoriesCopy = JSON.parse(JSON.stringify(categories));
    const prevHistoryCopy = JSON.parse(JSON.stringify(addedQuotesHistory));

    if (dragActionMode === "copy") {
      const newQuotes: Quote[] = quotesToProcess.map((q, idx) => ({
        id: `quote-${Date.now()}-${idx}-${Math.random().toString(36).substring(2, 6)}`,
        text: q.text,
        author: q.author,
        categoryId: targetCategoryId,
        createdAt: Date.now() - idx * 1000,
        rating: q.rating,
      }));
      setQuotes(prev => [...newQuotes, ...prev]);

      setLastAction({
        type: "copy",
        prevQuotes: prevQuotesCopy,
        prevCategories: prevCategoriesCopy,
        prevHistory: prevHistoryCopy,
        message: `Successfully copied ${quotesToProcess.length} quote${quotesToProcess.length !== 1 ? "s" : ""} to "${targetCategory?.name || "Target"}"`
      });
    } else {
      const idsToMove = quotesToProcess.map(q => q.id);
      setQuotes(prev =>
        prev.map(q => (idsToMove.includes(q.id) ? { ...q, categoryId: targetCategoryId } : q))
      );

      // Keep addedQuotesHistory categories synchronized when quotes are moved
      setAddedQuotesHistory(prev => {
        const updated = prev.map(item =>
          idsToMove.includes(item.id) ? { ...item, categoryId: targetCategoryId } : item
        );
        try {
          localStorage.setItem("quote_shuffle_added_history", JSON.stringify(updated));
        } catch (e) {
          console.error("LocalStorage set failed for history log during move.", e);
        }
        return updated;
      });

      setLastAction({
        type: "move",
        prevQuotes: prevQuotesCopy,
        prevCategories: prevCategoriesCopy,
        prevHistory: prevHistoryCopy,
        message: `Successfully moved ${quotesToProcess.length} quote${quotesToProcess.length !== 1 ? "s" : ""} to "${targetCategory?.name || "Target"}"`
      });
    }
    setPendingMove(null);
  };

  // Handlers for Quotes
const handleAddQuote = async (text: string, author: string, categoryId: string, rating?: 'up' | 'down' | null, originalFolderId?: string) => {
    // Derive the original folder from the category if not explicitly provided
    const categoryFolderId = categories.find(c => c.id === categoryId)?.folderId;
    const resolvedOriginalFolderId = originalFolderId || categoryFolderId || null;
    const newQuote: Quote = {
        id: `quote-${Date.now()}`,
        text,
        author: author || "Unknown",
        categoryId,
        createdAt: Date.now(),
        rating: rating || null,
        originalFolderId: resolvedOriginalFolderId,
    };
    setQuotes((prev) => [newQuote, ...prev]);

    if (session?.user) {
      await supabase.from("quotes").insert({
        id: newQuote.id,
        user_id: session.user.id,
        category_id: newQuote.categoryId,
        text: newQuote.text,
        author: newQuote.author,
        rating: newQuote.rating,
        is_active: true,
        font_size: null,
        original_folder_id: newQuote.originalFolderId,
      });
    }

    // Record in history
    const categoryName = categories.find(c => c.id === categoryId)?.name;
    const originalFolderName = resolvedOriginalFolderId
      ? (folders.find(f => f.id === resolvedOriginalFolderId)?.name
          || (resolvedOriginalFolderId === "forex" ? "FOREX"
              : resolvedOriginalFolderId === "bible" ? "BIBLE"
              : undefined))
      : undefined;

    setAddedQuotesHistory((prev) => {
      const entry = {
        id: newQuote.id,
        text: newQuote.text,
        author: newQuote.author,
        categoryId: newQuote.categoryId,
        categoryName,
        originalFolderId: newQuote.originalFolderId, // Store original folder ID in history
        originalFolderName, // Also store original folder name for later accurate restore
        addedAt: Date.now(),
      };
      return [entry, ...prev];
    });

    // Clear any pending undo action when a new quote is added
    setLastAction(null);
  };

  const handleClearAddedHistory = () => {
    setAddedQuotesHistory([]);
  };

  const handleDeleteQuote = async (id: string) => {
    setQuotes((prev) => prev.filter((q) => q.id !== id));
    if (activeSearchPlayList) {
      setActiveSearchPlayList((prev) => (prev ? prev.filter((q) => q.id !== id) : null));
    }
    if (session?.user) {
      await supabase.from("quotes").delete().eq("id", id);
    }
  };

  const handleDeleteHistoryEntries = async (ids: string[]) => {
    setQuotes((prev) => prev.filter((q) => !ids.includes(q.id)));
    if (activeSearchPlayList) {
      setActiveSearchPlayList((prev) => (prev ? prev.filter((q) => !ids.includes(q.id)) : null));
    }
    if (session?.user) {
      await supabase.from("quotes").delete().in("id", ids);
    }
  };

  const handleRestoreHistoryEntries = async (ids: string[]) => {
    const restoredQuotes: Quote[] = [];
    const restoredCategories: Category[] = [];
    const restoredFolders: Folder[] = [];
    const existingCategoryIds = categories.map((c) => c.id);
    const existingFolderIds = folders.map((f) => f.id);
    const userId = session?.user?.id;

    ids.forEach((id) => {
      if (quotes.some((q) => q.id === id)) return;
      const historyItem = addedQuotesHistory.find((item) => item.id === id);
      if (historyItem) {
        // If folder doesn't exist, prepare it for restoration
if (
  historyItem.originalFolderId &&
  !existingFolderIds.includes(historyItem.originalFolderId) &&
  !restoredFolders.some(f => f.id === historyItem.originalFolderId)
) {
  const fallbackName =
    historyItem.originalFolderName ||
    folders.find(f => f.id === historyItem.originalFolderId)?.name ||
    (historyItem.originalFolderId === "forex"
      ? "FOREX"
      : historyItem.originalFolderId === "bible"
      ? "BIBLE"
      : "Restored Folder");

  restoredFolders.push({
    id: historyItem.originalFolderId,
    name: fallbackName,
    isCustom: true,
  });
}
        // If category doesn't exist, prepare it for restoration
        if (!existingCategoryIds.includes(historyItem.categoryId) && !restoredCategories.some(c => c.id === historyItem.categoryId)) {
          restoredCategories.push({
            id: historyItem.categoryId,
            name: historyItem.categoryName || "Restored Category",
            folderId: historyItem.originalFolderId || folders[0]?.id || "forex",
            isCustom: true,
            isShufflable: true,
          });
        }

        restoredQuotes.push({
          id: historyItem.id,
          text: historyItem.text,
          author: historyItem.author,
          categoryId: historyItem.categoryId,
          createdAt: Date.now(),
          rating: null,
        });
      }
    });

    if (restoredQuotes.length === 0) return;

    const prevQuotesCopy = JSON.parse(JSON.stringify(quotes));
    const prevCategoriesCopy = JSON.parse(JSON.stringify(categories));
    const prevFoldersCopy = JSON.parse(JSON.stringify(folders));
    const prevHistoryCopy = JSON.parse(JSON.stringify(addedQuotesHistory));

    if (restoredFolders.length > 0) {
      setFolders((prev) => [...prev, ...restoredFolders]);
      if (userId) {
        const dbFolders = restoredFolders.map(f => ({
          id: f.id,
          user_id: userId,
          name: f.name,
        }));
        await supabase.from("folders").insert(dbFolders);
      }
    }

    if (restoredCategories.length > 0) {
      setCategories((prev) => [...prev, ...restoredCategories]);
      if (userId) {
        const dbCategories = restoredCategories.map(c => ({
          id: c.id,
          user_id: userId,
          name: c.name,
          folder_id: c.folderId,
          is_shufflable: c.isShufflable,
          is_custom: c.isCustom,
        }));
        await supabase.from("categories").insert(dbCategories);
      }
    }

    setQuotes((prev) => [...restoredQuotes, ...prev]);

    if (userId) {
      const dbQuotes = restoredQuotes.map(q => ({
        id: q.id,
        user_id: userId,
        category_id: q.categoryId,
        text: q.text,
        author: q.author,
        rating: null,
        is_active: true,
        font_size: null,
        created_at: new Date(q.createdAt).toISOString()
      }));
      await supabase.from("quotes").insert(dbQuotes);
    }

    setLastAction({
      type: "move",
      prevQuotes: prevQuotesCopy,
      prevCategories: prevCategoriesCopy,
      prevFolders: prevFoldersCopy,
      prevHistory: prevHistoryCopy,
      message: `Successfully restored ${restoredQuotes.length} selected quote${restoredQuotes.length !== 1 ? "s" : ""}${restoredCategories.length > 0 ? `, ${restoredCategories.length} category${restoredCategories.length !== 1 ? "ies" : ""}` : ""}${restoredFolders.length > 0 ? `, and ${restoredFolders.length} folder${restoredFolders.length !== 1 ? "s" : ""}` : ""}.`
    });
  };

  const handleRestoreQuote = async (id: string) => {
    const historyItem = addedQuotesHistory.find((item) => item.id === id);
    if (!historyItem) return;

    if (quotes.some((q) => q.id === id)) return;

    const userId = session?.user?.id;
    let categoryRestored = false;

    // Restore the original folder if it no longer exists
    const originalFolderId = historyItem.originalFolderId;
    if (originalFolderId && !folders.some(f => f.id === originalFolderId)) {
      // Try to use the original folder name from history; otherwise fall back to known defaults; lastly generic name
      const originalFolderNameGuess =
        historyItem.originalFolderName
        || folders.find(f => f.id === originalFolderId)?.name
        || (originalFolderId === "forex" ? "FOREX"
            : originalFolderId === "bible" ? "BIBLE"
            : "Restored Folder");

      const restoredFolder: Folder = {
        id: originalFolderId,
        name: originalFolderNameGuess,
        isCustom: true,
      };
      setFolders((prev) => [...prev, restoredFolder]);
      if (userId) {
        await supabase.from("folders").insert({
          id: restoredFolder.id,
          user_id: userId,
          name: restoredFolder.name,
        });
      }
    }

    // Check if category needs restoration
    if (!categories.some((c) => c.id === historyItem.categoryId)) {
      const newCategory: Category = {
        id: historyItem.categoryId,
        name: historyItem.categoryName || "Restored Category",
        folderId: originalFolderId || folders[0]?.id || "forex",
        isCustom: true,
        isShufflable: true,
      };
      setCategories((prev) => [...prev, newCategory]);
      if (userId) {
        await supabase.from("categories").insert({
          id: newCategory.id,
          user_id: userId,
          name: newCategory.name,
          folder_id: newCategory.folderId,
          is_shufflable: newCategory.isShufflable,
          is_custom: newCategory.isCustom,
        });
      }
      categoryRestored = true;
    }

    const restoredQuote: Quote = {
      id: historyItem.id,
      text: historyItem.text,
      author: historyItem.author,
      categoryId: historyItem.categoryId,
      createdAt: Date.now(),
      rating: null,
    };

    const prevQuotesCopy = JSON.parse(JSON.stringify(quotes));
    const prevCategoriesCopy = JSON.parse(JSON.stringify(categories));
    const prevHistoryCopy = JSON.parse(JSON.stringify(addedQuotesHistory));

    setQuotes((prev) => [restoredQuote, ...prev]);

    if (userId) {
      await supabase.from("quotes").insert({
        id: restoredQuote.id,
        user_id: userId,
        category_id: restoredQuote.categoryId,
        text: restoredQuote.text,
        author: restoredQuote.author,
        rating: null,
        is_active: true,
        font_size: null,
      });
    }

    setLastAction({
      type: "move",
      prevQuotes: prevQuotesCopy,
      prevCategories: prevCategoriesCopy,
      prevHistory: prevHistoryCopy,
      message: `Successfully restored quote: "${historyItem.text.slice(0, 30)}..."${categoryRestored ? ` (Category "${historyItem.categoryName || "Restored"}" was also restored)` : ""}`
    });
  };

  const handleRateQuote = async (id: string, rating: 'up' | 'down' | null) => {
    setQuotes((prev) =>
      prev.map((q) => (q.id === id ? { ...q, rating } : q))
    );
    if (activeSearchPlayList) {
      setActiveSearchPlayList((prev) =>
        prev ? prev.map((q) => (q.id === id ? { ...q, rating } : q)) : null
      );
    }
    if (session?.user) {
      await supabase.from("quotes").update({ rating }).eq("id", id);
    }
  };

  const handleUpdateQuote = async (id: string, text: string, author: string, categoryId?: string, fontSize?: number) => {
    setQuotes((prev) =>
      prev.map((q) => {
        if (q.id === id) {
          const updated = { ...q, text, author, categoryId: categoryId ?? q.categoryId };
          if (fontSize === -1) {
            delete updated.fontSize;
          } else if (fontSize !== undefined) {
            updated.fontSize = fontSize;
          }
          return updated;
        }
        return q;
      })
    );
    if (activeSearchPlayList) {
      setActiveSearchPlayList((prev) =>
        prev
          ? prev.map((q) => {
              if (q.id === id) {
                const updated = { ...q, text, author, categoryId: categoryId ?? q.categoryId };
                if (fontSize === -1) {
                  delete updated.fontSize;
                } else if (fontSize !== undefined) {
                  updated.fontSize = fontSize;
                }
                return updated;
              }
              return q;
            })
          : null
      );
    }
    if (session?.user) {
      const updates: any = { text, author };
      if (categoryId !== undefined) updates.category_id = categoryId;
      if (fontSize === -1) {
        updates.font_size = null;
      } else if (fontSize !== undefined) {
        updates.font_size = fontSize;
      }
      await supabase.from("quotes").update(updates).eq("id", id);
    }
  };

  const handleReorderQuotes = async (reorderedForCategory: Quote[]) => {
    const now = Date.now();
    const updatedCategoryQuotes = reorderedForCategory.map((q, idx) => ({
      ...q,
      createdAt: now - idx * 1000,
    }));

    setQuotes((prev) => {
      const otherCategoryQuotes = prev.filter((q) => q.categoryId !== activeCategoryId);
      return [...otherCategoryQuotes, ...updatedCategoryQuotes];
    });

    if (session?.user) {
      for (let i = 0; i < updatedCategoryQuotes.length; i++) {
        const q = updatedCategoryQuotes[i];
        await supabase
          .from("quotes")
          .update({ created_at: new Date(q.createdAt).toISOString() })
          .eq("id", q.id);
      }
    }
  };

  const handleImport = async (
    importedCategories: Category[],
    importedQuotes: Quote[],
    mode: "merge" | "overwrite",
    importedFolders?: Folder[]
  ) => {
    let nextFolders = folders;
    let nextCategories = categories;
    let nextQuotes = quotes;

    if (mode === "overwrite") {
      if (importedFolders && importedFolders.length > 0) {
        nextFolders = importedFolders;
      } else {
        nextFolders = [
          { id: "forex", name: "FOREX", isCustom: false },
          { id: "bible", name: "BIBLE", isCustom: false }
        ];
      }

      const mappedCats = importedCategories.map(c => ({
        ...c,
        folderId: c.folderId || "forex"
      }));
      nextCategories = mappedCats;
      nextQuotes = importedQuotes;
      if (mappedCats.length > 0) {
        setActiveCategoryId(mappedCats[0].id);
      }
    } else {
      // MERGE MODE
      if (importedFolders && importedFolders.length > 0) {
        const mergedFolders = [...folders];
        importedFolders.forEach((f) => {
          const exists = mergedFolders.find(
            (uf) => uf.id === f.id || uf.name.toLowerCase() === f.name.toLowerCase()
          );
          if (!exists) {
            mergedFolders.push(f);
          }
        });
        nextFolders = mergedFolders;
      }

      const mergedCategories = [...categories];
      importedCategories.forEach((importedCat) => {
        const withFolder = {
          ...importedCat,
          folderId: importedCat.folderId || "forex"
        };
        const exists = mergedCategories.find(
          (c) =>
            c.id === withFolder.id ||
            c.name.toLowerCase() === withFolder.name.toLowerCase()
        );
        if (!exists) {
          mergedCategories.push(withFolder);
        }
      });
      nextCategories = mergedCategories;

      const mergedQuotes = [...quotes];
      importedQuotes.forEach((importedQuote) => {
        let finalCatId = importedQuote.categoryId;
        const importedCat = importedCategories.find(c => c.id === importedQuote.categoryId);
        if (importedCat) {
          const matchingExistingCat = mergedCategories.find(
            c => c.name.toLowerCase() === importedCat.name.toLowerCase()
          );
          if (matchingExistingCat) {
            finalCatId = matchingExistingCat.id;
          }
        }

        const quoteExists = mergedQuotes.find(
          (q) =>
            q.text.toLowerCase().trim() === importedQuote.text.toLowerCase().trim()
        );

        if (!quoteExists) {
          mergedQuotes.push({
            ...importedQuote,
            categoryId: finalCatId,
          });
        }
      });
      nextQuotes = mergedQuotes;
    }

    setFolders(nextFolders);
    setCategories(nextCategories);
    setQuotes(nextQuotes);

    if (session?.user) {
      await syncFoldersToSupabase(nextFolders, session.user.id);
      await syncCategoriesToSupabase(nextCategories, session.user.id);
      await syncQuotesToSupabase(nextQuotes, session.user.id);
    }
  };

  const handlePlaySearchResults = (results: Quote[], query: string) => {
    setActiveSearchPlayList(results);
    setActiveSearchQuery(query);
    setShuffleFavoritesOnly(false);
    setActiveTab("player");
    setIsSearchOpen(false);
  };

  const handleNavigateToQuote = (quoteId: string, categoryId: string) => {
    const cat = categories.find((c) => c.id === categoryId);
    if (cat) {
      setActiveCategoryId(categoryId);
    }
    setTargetEditQuoteId(quoteId);
    setActiveTab("manage");
    setIsSearchOpen(false);
  };

  // Derived properties
  const activeCategory = categories.find((c) => c.id === activeCategoryId);
  const filteredQuotes = quotes.filter((q) => q.categoryId === activeCategoryId);
  const activeFont = fonts.find((f) => f.id === selectedFontId) || fonts[0] || QUOTE_FONTS[0];
  const activeGreekFont = fonts.find((f) => f.id === selectedGreekFontId) || fonts[0] || QUOTE_FONTS[0];

  const handleSignOut = async () => {
    await supabase.auth.signOut();
  };

  const handleUndoLastAction = async () => {
    if (!lastAction) return;
    setQuotes(lastAction.prevQuotes);
    setCategories(lastAction.prevCategories);
    setAddedQuotesHistory(lastAction.prevHistory);
    if (lastAction.prevFolders) {
      setFolders(lastAction.prevFolders);
    }
    if (session?.user) {
      await syncQuotesToSupabase(lastAction.prevQuotes, session.user.id);
      await syncCategoriesToSupabase(lastAction.prevCategories, session.user.id);
      if (lastAction.prevFolders) {
        await syncFoldersToSupabase(lastAction.prevFolders, session.user.id);
      }
    }
    setLastAction(null);
  };

  const handleUpdateAllQuotes = async (updatedQuotes: Quote[] | ((prev: Quote[]) => Quote[])) => {
    if (typeof updatedQuotes === "function") {
      setQuotes((prev) => {
        const resolved = updatedQuotes(prev);
        if (session?.user) {
          syncQuotesToSupabase(resolved, session.user.id);
        }
        return resolved;
      });
    } else {
      setQuotes(updatedQuotes);
      if (session?.user) {
        syncQuotesToSupabase(updatedQuotes, session.user.id);
      }
    }
  };

  if (loadingSession) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-zinc-950">
        <div className="w-10 h-10 border-4 border-purple-500/30 border-t-purple-500 rounded-full animate-spin"></div>
      </div>
    );
  }

  if (!session) {
    return <AuthScreen />;
  }

  if (loadingData) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-radial from-slate-900 via-zinc-950 to-black gap-4 text-center">
        <div className="w-10 h-10 border-4 border-purple-500/30 border-t-purple-500 rounded-full animate-spin"></div>
        <p className="text-sm font-sans text-zinc-400">Loading your quote library...</p>
      </div>
    );
  }

  return (
    <div
      id="quote-app-root"
      className="flex flex-col md:flex-row h-screen w-screen bg-stone-50/50 text-stone-800 font-sans overflow-hidden"
      style={{ 
        "--quote-font-en": activeFont.cssValue,
        "--quote-font-el": activeGreekFont.cssValue,
        "--quote-font": activeFont.cssValue 
      } as React.CSSProperties}
    >
      {/* Mobile Header Banner */}
      <div className="md:hidden bg-stone-900 text-white p-4 flex items-center justify-between border-b border-stone-800 shrink-0">
        <div className="flex items-center gap-2">
          <BookMarked className="w-5 h-5 text-amber-500" />
          <span className="font-serif font-bold text-lg">Quote Shuffle</span>
        </div>
        <div className="flex items-center gap-1.5">
          <button
            id="mobile-backup-trigger"
            onClick={() => setIsImportExportOpen(true)}
            className="p-1.5 hover:bg-stone-800 rounded-lg text-stone-300 hover:text-white transition-colors cursor-pointer"
            title="Import or Export Library"
          >
            <FileJson className="w-5 h-5 text-amber-500" />
          </button>
          <button
            id="mobile-drawer-toggle"
            onClick={() => setIsMobileSidebarOpen(true)}
            className="p-1.5 hover:bg-stone-800 rounded-lg transition-colors"
            title="Open Categories"
          >
            <Menu className="w-5.5 h-5.5" />
          </button>
        </div>
      </div>

      {/* Mobile Drawer Overlay */}
      {isMobileSidebarOpen && (
        <div className="md:hidden fixed inset-0 z-50 flex">
          {/* Backdrop */}
          <div
            className="fixed inset-0 bg-stone-900/60 backdrop-blur-xs transition-opacity"
            onClick={() => setIsMobileSidebarOpen(false)}
          />

          {/* Sidebar Panel Container */}
          <div className="relative flex flex-col w-80 max-w-[85vw] bg-white h-full shadow-2xl transition-transform transform duration-300">
            {/* Close button inside drawer */}
            <button
              id="close-drawer-btn"
              onClick={() => setIsMobileSidebarOpen(false)}
              className="absolute top-4 right-4 p-2 bg-stone-100 text-stone-600 rounded-full hover:bg-stone-200 transition-all z-10"
              title="Close Panel"
            >
              <X className="w-4 h-4" />
            </button>

            <div className="flex-1 overflow-hidden" onClick={() => setIsMobileSidebarOpen(false)}>
              <Sidebar
                folders={folders}
                categories={categories}
                quotes={quotes}
                activeCategoryId={activeCategoryId}
                setActiveCategoryId={setActiveCategoryId}
                onAddFolder={handleAddFolder}
                onDeleteFolder={handleDeleteFolder}
                onUpdateFolder={handleUpdateFolder}
                onAddCategory={handleAddCategory}
                onDeleteCategory={handleDeleteCategory}
                onToggleShuffle={handleToggleShuffle}
                onToggleAllShuffle={handleToggleAllShuffle}
                shuffleFavoritesOnly={activeTab === "player" && shuffleFavoritesOnly}
                onDisableFavoritesOnly={() => setShuffleFavoritesOnly(false)}
                onUpdateCategoryFolder={handleUpdateCategoryFolder}
                onMoveQuotes={handleInitiateMoveQuotes}
                onToggleFolderShuffle={handleToggleFolderShuffle}
                onPlayOnlyFolder={handlePlayOnlyFolder}
                onPlayOnlyCategory={handlePlayOnlyCategory}
                onSignOut={handleSignOut}
              />
            </div>
          </div>
        </div>
      )}

      {/* Desktop Sidebar (Visible on large screens) */}
      <div 
        className={`hidden md:flex h-full shrink-0 transition-all duration-300 ease-in-out relative ${
          isSidebarCollapsed ? "w-0 opacity-0 pointer-events-none" : "w-80 opacity-100"
        }`}
      >
        <div className="w-80 h-full flex flex-col overflow-hidden">
          <Sidebar
            folders={folders}
            categories={categories}
            quotes={quotes}
            activeCategoryId={activeCategoryId}
            setActiveCategoryId={setActiveCategoryId}
            onAddFolder={handleAddFolder}
            onDeleteFolder={handleDeleteFolder}
            onUpdateFolder={handleUpdateFolder}
            onAddCategory={handleAddCategory}
            onDeleteCategory={handleDeleteCategory}
            onToggleShuffle={handleToggleShuffle}
            onToggleAllShuffle={handleToggleAllShuffle}
            shuffleFavoritesOnly={activeTab === "player" && shuffleFavoritesOnly}
            onDisableFavoritesOnly={() => setShuffleFavoritesOnly(false)}
            onUpdateCategoryFolder={handleUpdateCategoryFolder}
            onMoveQuotes={handleInitiateMoveQuotes}
            onToggleFolderShuffle={handleToggleFolderShuffle}
            onPlayOnlyFolder={handlePlayOnlyFolder}
            onPlayOnlyCategory={handlePlayOnlyCategory}
            onSignOut={handleSignOut}
          />
        </div>
      </div>

      {/* Main Right Panel */}
      <main className="flex-1 flex flex-col h-full overflow-hidden bg-stone-50/20">
        {/* Navigation Tabs Bar */}
        <div id="master-tabs-bar" className="bg-white border-b border-stone-200 px-6 py-4 flex flex-col sm:flex-row items-center justify-between gap-4 shrink-0">
          {/* Active indicator or title */}
          <div className="flex items-center gap-4">
            {/* Collapse/Expand Sidebar Toggle (Desktop Only) */}
            <button
              id="desktop-sidebar-toggle-btn"
              onClick={toggleSidebar}
              className="hidden md:flex items-center justify-center p-2 rounded-xl border border-stone-200 bg-white hover:bg-stone-50 text-stone-600 hover:text-stone-950 transition-all cursor-pointer shadow-2xs hover:border-amber-500 active:scale-95"
              title={isSidebarCollapsed ? "Show Sidebar" : "Hide Sidebar"}
            >
              {isSidebarCollapsed ? (
                <div className="flex items-center gap-1.5 px-0.5 text-xs font-bold text-amber-600">
                  <ChevronRight className="w-4 h-4 animate-bounce-horizontal" />
                  <span>Open Folders</span>
                </div>
              ) : (
                <ChevronLeft className="w-4 h-4 text-stone-500" />
              )}
            </button>

            <div className="hidden sm:flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-amber-600" />
              <span className="text-xs font-semibold text-stone-400 uppercase tracking-wider">
                Mode Selection
              </span>
            </div>
            <button
              id="import-export-trigger-btn"
              onClick={() => setIsImportExportOpen(true)}
              className="flex items-center gap-1.5 border border-stone-200 hover:border-amber-500 hover:text-amber-850 bg-white text-stone-600 font-sans text-xs font-semibold py-1.5 px-3 rounded-xl shadow-xs transition-all cursor-pointer hover:bg-stone-50"
              title="Import or Export Library"
            >
              <FileJson className="w-4 h-4 text-amber-600" />
              <span>Backup (JSON)</span>
            </button>

            <button
              id="search-library-trigger-btn"
              onClick={() => setIsSearchOpen(true)}
              className="flex items-center gap-1.5 border border-stone-200 hover:border-amber-500 hover:text-amber-850 bg-white text-stone-600 font-sans text-xs font-semibold py-1.5 px-3 rounded-xl shadow-xs transition-all cursor-pointer hover:bg-stone-50"
              title="Search all quotes and play slideshow of results"
            >
              <Search className="w-4 h-4 text-amber-600" />
              <span>Search Library</span>
            </button>
          </div>

          {/* Styled Pill Selector Tabs */}
          <div className="flex bg-stone-100 p-1.5 rounded-2xl border border-stone-200 w-full sm:w-auto">
            <button
              id="tab-player-select"
              onClick={() => setActiveTab("player")}
              className={`flex-1 sm:flex-initial flex items-center justify-center gap-2 px-6 py-2 rounded-xl text-xs font-semibold uppercase tracking-wider transition-all duration-200 cursor-pointer ${
                activeTab === "player"
                  ? "bg-stone-900 text-white shadow-md font-bold"
                  : "text-stone-500 hover:text-stone-800"
              }`}
            >
              <Shuffle className="w-3.5 h-3.5" />
              <span>Shuffle Player</span>
            </button>

            <button
              id="tab-catalog-select"
              onClick={() => setActiveTab("manage")}
              className={`flex-1 sm:flex-initial flex items-center justify-center gap-2 px-6 py-2 rounded-xl text-xs font-semibold uppercase tracking-wider transition-all duration-200 cursor-pointer ${
                activeTab === "manage"
                  ? "bg-stone-900 text-white shadow-md font-bold"
                  : "text-stone-500 hover:text-stone-800"
              }`}
            >
              <BookOpen className="w-3.5 h-3.5" />
              <span>Quote Catalog</span>
            </button>

            <button
              id="tab-admin-select"
              onClick={() => setActiveTab("admin")}
              className={`flex-1 sm:flex-initial flex items-center justify-center gap-2 px-6 py-2 rounded-xl text-xs font-semibold uppercase tracking-wider transition-all duration-200 cursor-pointer ${
                activeTab === "admin"
                  ? "bg-stone-900 text-white shadow-md font-bold"
                  : "text-stone-500 hover:text-stone-800"
              }`}
            >
              <ShieldAlert className="w-3.5 h-3.5" />
              <span>ADMIN</span>
            </button>
          </div>
        </div>

        {/* Dynamic Tab Body */}
        <div className="flex-1 overflow-y-auto bg-stone-50/10">
          {activeTab === "player" ? (
            <ShufflePlayer
              activeCategoryId={activeCategoryId}
              categories={categories}
              quotes={filteredQuotes}
              allQuotes={quotes}
              onRateQuote={handleRateQuote}
              onUpdateQuote={handleUpdateQuote}
              onDeleteQuote={handleDeleteQuote}
              shuffleFavoritesOnly={shuffleFavoritesOnly}
              setShuffleFavoritesOnly={setShuffleFavoritesOnly}
              searchPlayList={activeSearchPlayList}
              searchQuery={activeSearchQuery}
              onClearSearchPlay={() => {
                setActiveSearchPlayList(null);
                setActiveSearchQuery("");
              }}
              initialQuoteId={initialQuoteId || undefined}
              onClearInitialQuoteId={() => setInitialQuoteId(null)}
              onExitZenMode={() => {
                if (initialQuoteId) {
                   setActiveTab("manage");
                }
              }}
              selectedFontId={selectedFontId}
              selectedGreekFontId={selectedGreekFontId}
              onSelectFontId={setSelectedFontId}
              onSelectGreekFontId={setSelectedGreekFontId}
              fonts={fonts}
              onDeleteFont={handleDeleteFont}
              favoriteFontIds={favoriteFontIds}
              onToggleFavoriteFont={handleToggleFavoriteFont}
              zenTextWidth={zenTextWidth}
              onPlayOnlyCategory={handlePlayOnlyCategory}
              zenBgColor={zenBgColor}
              onZenBgColorChange={setZenBgColor}
              savedGradients={savedGradients}
              onSavedGradientsChange={setSavedGradients}
              randomizeFontMode={randomizeFontMode}
              onRandomizeFontModeChange={setRandomizeFontMode}
              alternatingFolders={alternatingFolders}
              onAlternatingFoldersChange={setAlternatingFolders}
            />
          ) : activeTab === "admin" ? (
            <AdminPanel
              categories={categories}
              quotes={quotes}
              onDeleteQuote={handleDeleteQuote}
              onRateQuote={handleRateQuote}
              onPlayThumbsUpSlideshow={() => {
                setShuffleFavoritesOnly(true);
                setActiveTab("player");
              }}
              selectedFontId={selectedFontId}
              onSelectFontId={setSelectedFontId}
              selectedGreekFontId={selectedGreekFontId}
              onSelectGreekFontId={setSelectedGreekFontId}
              previewEn={previewEn}
              previewEl={previewEl}
              fonts={fonts}
              favoriteFontIds={favoriteFontIds}
              onToggleFavoriteFont={handleToggleFavoriteFont}
              onAddFont={handleAddFont}
              onDeleteFont={handleDeleteFont}
              onResetFonts={handleResetFonts}
              zenTextWidth={zenTextWidth}
              onSelectZenTextWidth={setZenTextWidth}
              addedQuotesHistory={addedQuotesHistory}
              onClearAddedHistory={handleClearAddedHistory}
              onNavigateToQuote={handleNavigateToQuote}
              onRestoreQuote={handleRestoreQuote}
              onDeleteHistoryEntries={handleDeleteHistoryEntries}
              onRestoreHistoryEntries={handleRestoreHistoryEntries}
              deletedFontIds={deletedFontIds}
              onDeletedFontIdsChange={setDeletedFontIds}
              deletedFontsMetadata={deletedFontsMetadata}
              onDeletedFontsMetadataChange={setDeletedFontsMetadata}
              multilingualFontIds={multilingualFontIds}
              onMultilingualFontIdsChange={setMultilingualFontIds}
              previewFontSize={previewFontSize}
              onPreviewFontSizeChange={setPreviewFontSize}
            />
          ) : activeCategory ? (
            <QuoteManager
              category={activeCategory}
              categories={categories}
              quotes={filteredQuotes}
              allQuotes={quotes}
              onAddQuote={handleAddQuote}
              onDeleteQuote={handleDeleteQuote}
              onRateQuote={handleRateQuote}
                  onUpdateQuote={handleUpdateQuote}
                  onUpdateCategory={handleUpdateCategory}
                  onDeleteCategory={handleDeleteCategory}
                  onReorderQuotes={handleReorderQuotes}
              onUpdateAllQuotes={handleUpdateAllQuotes}
              onPlayQuote={(id) => {
                setInitialQuoteId(id);
                setActiveTab("player");
              }}
              targetEditQuoteId={targetEditQuoteId}
              onClearTargetEditQuoteId={() => setTargetEditQuoteId(null)}
            />
          ) : (
            <div className="h-full flex items-center justify-center text-stone-400 p-8 text-center font-serif">
              <div>
                <BookMarked className="w-12 h-12 mx-auto mb-4 text-stone-300" />
                <p className="text-lg font-medium">No active category selected.</p>
                <p className="text-sm font-sans mt-1">Please create or select a category in the sidebar.</p>
              </div>
            </div>
          )}
        </div>
      </main>

      {/* Import / Export JSON Dialog */}
      <ImportExportModal
        folders={folders}
        categories={categories}
        quotes={quotes}
        isOpen={isImportExportOpen}
        onClose={() => setIsImportExportOpen(false)}
        onImport={handleImport}
      />

      {/* Global Search Dialog */}
      <SearchModal
        isOpen={isSearchOpen}
        onClose={() => setIsSearchOpen(false)}
        quotes={quotes}
        categories={categories}
        onPlaySearchResults={handlePlaySearchResults}
        onNavigateToQuote={handleNavigateToQuote}
      />

      {/* Bulk Move/Copy Quotes Confirmation Dialog */}
      <AnimatePresence>
        {pendingMove && (() => {
          const actionVerb = dragActionMode === "copy" ? "Copy" : "Move";
          return (
            <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-stone-900/65 backdrop-blur-[2px]">
              <motion.div
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.95 }}
                className="bg-white border border-stone-200 shadow-2xl rounded-3xl w-full max-w-xl flex flex-col max-h-[85vh] relative z-10"
              >
                {/* Header */}
                <div className="flex items-center justify-between border-b border-stone-150 px-6 py-4 shrink-0">
                  <div className="flex items-center gap-2">
                    <Sparkles className="w-5 h-5 text-amber-600" />
                    <h3 className="font-serif text-lg font-bold text-stone-900">
                      Bulk {actionVerb} Quotes to "{targetCategory?.name}"
                    </h3>
                  </div>
                  <button
                    type="button"
                    onClick={() => setPendingMove(null)}
                    className="text-stone-400 hover:text-stone-600 transition-colors p-1.5 rounded-lg hover:bg-stone-50 cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                {/* Content Body */}
                <div className="flex-1 overflow-y-auto p-6 flex flex-col gap-4">
                  {/* Action Mode Selection */}
                  <div className="flex flex-wrap items-center justify-between gap-3 bg-stone-50 border border-stone-200 p-3.5 rounded-2xl">
                    <span className="text-xs font-semibold text-stone-600 uppercase tracking-wider">
                      Action Mode
                    </span>
                    <div className="flex bg-stone-100 p-1 rounded-xl border border-stone-200 shadow-3xs">
                      <button
                        type="button"
                        onClick={() => setDragActionMode("move")}
                        className={`px-3 py-1.5 rounded-lg font-sans text-xs font-bold transition-all cursor-pointer ${
                          dragActionMode === "move"
                            ? "bg-stone-850 text-white shadow-3xs"
                            : "text-stone-500 hover:text-stone-750"
                        }`}
                      >
                        Move (Cut & Paste)
                      </button>
                      <button
                        type="button"
                        onClick={() => setDragActionMode("copy")}
                        className={`px-3 py-1.5 rounded-lg font-sans text-xs font-bold transition-all cursor-pointer ${
                          dragActionMode === "copy"
                            ? "bg-amber-600 text-white shadow-3xs"
                            : "text-stone-500 hover:text-stone-750"
                        }`}
                      >
                        Copy (Duplicate)
                      </button>
                    </div>
                  </div>

                  {/* Top Row: Preview title, A+/A- controls */}
                  <div className="flex flex-wrap items-center justify-between gap-3 bg-stone-50 border border-stone-200 p-3.5 rounded-2xl">
                    <div className="flex items-center gap-3">
                      <span className="text-xs font-semibold text-stone-600 uppercase tracking-wider">
                        Preview ({activeMoveQuotes.length} quotes)
                      </span>
                      {/* Font Size Modifier Controls for Move Preview */}
                      <div className="flex items-center gap-1 border border-stone-200 bg-white px-2 py-0.5 rounded-xl text-stone-600 font-sans text-xs shadow-3xs shrink-0">
                        <span className="font-semibold text-stone-500 mr-1 select-none text-[10px]">Size:</span>
                        <button
                          type="button"
                          onClick={() => setMoveFontSizeLevel(prev => Math.max(1, prev - 1))}
                          disabled={moveFontSizeLevel === 1}
                          className="w-5 h-5 flex items-center justify-center rounded-lg hover:bg-stone-100 disabled:opacity-40 font-bold transition-colors cursor-pointer text-stone-700 text-xs"
                          title="Decrease preview font size"
                        >
                          A-
                        </button>
                        <span className="w-4 text-center font-bold text-amber-700 select-none text-xs">{moveFontSizeLevel}</span>
                        <button
                          type="button"
                          onClick={() => setMoveFontSizeLevel(prev => Math.min(8, prev + 1))}
                          disabled={moveFontSizeLevel === 8}
                          className="w-5 h-5 flex items-center justify-center rounded-lg hover:bg-stone-100 disabled:opacity-40 font-bold transition-colors cursor-pointer text-stone-700 text-xs"
                          title="Increase preview font size"
                        >
                          A+
                        </button>
                      </div>
                    </div>
                    <div className="text-[10px] font-bold text-stone-500 uppercase tracking-wider bg-stone-100 border border-stone-250 px-2.5 py-1 rounded-lg">
                      Source: "{sourceCategory?.name}"
                    </div>
                  </div>

                  {/* View Filter selection row */}
                  <div className="flex items-center gap-1.5 flex-wrap px-1">
                    <span className="text-stone-500 font-sans text-xs font-semibold select-none mr-1.5">View Filter:</span>
                    <button
                      type="button"
                      onClick={() => setMoveModalFilter("all")}
                      className={`px-3 py-1 rounded-lg font-sans text-xs font-bold border transition-all cursor-pointer ${
                        moveModalFilter === "all"
                          ? "bg-stone-850 border-stone-900 text-white shadow-3xs"
                          : "bg-white border-stone-200 text-stone-600 hover:bg-stone-50"
                      }`}
                    >
                      All ({activeMoveQuotes.length})
                    </button>
                    <button
                      type="button"
                      onClick={() => setMoveModalFilter("unique")}
                      className={`px-3 py-1 rounded-lg font-sans text-xs font-bold border transition-all cursor-pointer ${
                        moveModalFilter === "unique"
                          ? "bg-amber-600 border-amber-700 text-white shadow-3xs"
                          : "bg-white border-stone-200 text-stone-600 hover:bg-stone-50"
                      }`}
                      title="Excludes duplicates in this category"
                    >
                      Unique / Importable ({moveUniques.length})
                    </button>
                    <button
                      type="button"
                      onClick={() => setMoveModalFilter("new")}
                      className={`px-3 py-1 rounded-lg font-sans text-xs font-bold border transition-all cursor-pointer ${
                        moveModalFilter === "new"
                          ? "bg-emerald-600 border-emerald-700 text-white shadow-3xs"
                          : "bg-white border-stone-200 text-stone-600 hover:bg-stone-50"
                      }`}
                      title="Only shows brand-new quotes not in any category"
                    >
                      New Only ({moveNews.length})
                    </button>
                  </div>

                  {/* Scrollable list of quotes to move */}
                  <div className="border border-stone-200 rounded-2xl max-h-[350px] overflow-y-auto divide-y divide-stone-150 bg-stone-50/50 shadow-2xs">
                    {visibleMovedQuotes.length === 0 ? (
                      <div className="p-10 text-center text-stone-500 font-sans text-sm">
                        <p className="font-serif italic font-medium text-stone-700 mb-1">
                          No quotes match the selected filter.
                        </p>
                        <p className="text-xs text-stone-400">
                          Try choosing "All" or keep some quotes in the list.
                        </p>
                      </div>
                    ) : (
                      visibleMovedQuotes.map((q) => {
                        const existStatus = checkMoveQuoteExistence(q.text, q.id);
                        return (
                          <div key={q.id} className="p-5 flex items-start justify-between gap-5 hover:bg-white transition-colors">
                            <div className="flex-1 min-w-0">
                              <p className={`font-serif text-stone-850 leading-relaxed italic font-medium ${getBulkFontSizeClass(moveFontSizeLevel)}`}>
                                "{q.text}"
                              </p>
                              <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1.5 mt-2">
                                <span className="text-[11px] md:text-xs font-bold text-stone-500 uppercase tracking-widest shrink-0">
                                  — {q.author}
                                </span>
                                {existStatus.status === "same_category" && (
                                  <span className="inline-flex items-center text-[9px] font-bold text-blue-700 bg-blue-50 border border-blue-200 px-2 py-0.5 rounded-md select-none font-sans uppercase tracking-wider">
                                    In Category: {targetCategory?.name}
                                  </span>
                                )}
                                {existStatus.status === "other_category" && (
                                  <span className="inline-flex items-center text-[9px] font-bold text-blue-700 bg-blue-50 border border-blue-200 px-2 py-0.5 rounded-md select-none font-sans uppercase tracking-wider" title={`Found in category: ${existStatus.otherCategoryName}`}>
                                    In Category: {existStatus.otherCategoryName}
                                  </span>
                                )}
                                {existStatus.status === "new" && (
                                  <span className="inline-flex items-center text-[9px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-md select-none font-sans uppercase tracking-wider">
                                    New
                                  </span>
                                )}
                              </div>
                            </div>
                            <button
                              type="button"
                              onClick={() => {
                                setMoveQuoteIds(prev => prev.filter(id => id !== q.id));
                              }}
                              className="text-stone-400 hover:text-red-600 p-1 rounded-lg transition-colors cursor-pointer shrink-0 mt-1"
                              title="Exclude this quote from action"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        );
                      })
                    )}
                  </div>
                </div>

                {/* Footer */}
                <div className="border-t border-stone-150 px-6 py-4 flex gap-3 justify-end bg-stone-50 rounded-b-3xl shrink-0">
                  <button
                    type="button"
                    onClick={() => setPendingMove(null)}
                    className="px-4 py-2 border border-stone-250 bg-white text-stone-600 font-sans text-xs font-semibold rounded-xl cursor-pointer hover:bg-stone-50 transition-colors shadow-2xs"
                  >
                    Cancel
                  </button>

                  {moveModalFilter === "unique" ? (
                    <button
                      type="button"
                      onClick={() => handleExecuteMove(true)}
                      disabled={moveUniques.length === 0}
                      className="px-4 py-2 bg-amber-600 hover:bg-amber-700 text-white font-sans text-xs font-bold rounded-xl cursor-pointer transition-all shadow-xs disabled:opacity-45 disabled:cursor-not-allowed"
                    >
                      {actionVerb} {moveUniques.length} Unique Quotes
                    </button>
                  ) : moveModalFilter === "new" ? (
                    <button
                      type="button"
                      onClick={() => handleExecuteMove(false)}
                      disabled={moveNews.length === 0}
                      className="px-4 py-2 bg-amber-600 hover:bg-amber-700 text-white font-sans text-xs font-bold rounded-xl cursor-pointer transition-all shadow-xs disabled:opacity-45 disabled:cursor-not-allowed"
                    >
                      {actionVerb} {moveNews.length} New Quotes
                    </button>
                  ) : moveDuplicates.length > 0 ? (
                    <>
                      <button
                        type="button"
                        onClick={() => handleExecuteMove(true)}
                        disabled={moveUniques.length === 0}
                        className="px-4 py-2 bg-amber-600 hover:bg-amber-700 text-white font-sans text-xs font-bold rounded-xl cursor-pointer transition-all shadow-xs disabled:opacity-45 disabled:cursor-not-allowed"
                      >
                        {actionVerb} {moveUniques.length} Unique Quotes
                      </button>
                      <button
                        type="button"
                        onClick={() => handleExecuteMove(false)}
                        className="px-4 py-2 bg-stone-900 hover:bg-stone-850 text-white font-sans text-xs font-bold rounded-xl cursor-pointer transition-all shadow-xs"
                      >
                        {actionVerb} All anyway ({activeMoveQuotes.length})
                      </button>
                    </>
                  ) : (
                    <button
                      type="button"
                      onClick={() => handleExecuteMove(false)}
                      disabled={activeMoveQuotes.length === 0}
                      className="px-4 py-2 bg-amber-600 hover:bg-amber-700 text-white font-sans text-xs font-bold rounded-xl cursor-pointer transition-all shadow-xs disabled:opacity-45 disabled:cursor-not-allowed"
                    >
                      Confirm {actionVerb} ({activeMoveQuotes.length})
                    </button>
                  )}
                </div>
              </motion.div>
            </div>
          );
        })()}
      </AnimatePresence>
      <SelectionFormattingToolbar
        quotes={quotes}
        previewEn={previewEn}
        previewEl={previewEl}
        onUpdateQuoteText={handleUpdateQuoteText}
      />

      {/* Undo Action Toast Notification */}
      <AnimatePresence>
        {lastAction && (
          <motion.div
            initial={{ opacity: 0, y: 50, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 30, scale: 0.95 }}
            className="fixed bottom-6 left-1/2 -translate-x-1/2 md:left-auto md:right-6 md:translate-x-0 z-50 flex items-center gap-3.5 bg-stone-900 border border-stone-800 text-stone-100 px-5 py-4 rounded-2xl shadow-xl w-[92vw] max-w-sm sm:w-auto shrink-0 select-none"
          >
            <div className="flex-1 min-w-0 pr-1">
              <p className="text-xs font-semibold font-sans text-stone-400">
                Action completed
              </p>
              <p className="text-xs font-bold font-sans text-stone-200 mt-0.5 leading-normal">
                {lastAction.message}
              </p>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={handleUndoLastAction}
                className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold font-sans text-amber-500 hover:text-amber-400 bg-stone-800 hover:bg-stone-750 border border-stone-700 hover:border-stone-600 rounded-lg shadow-3xs cursor-pointer transition-all duration-150 active:scale-95"
              >
                <Undo2 className="w-3.5 h-3.5" />
                <span>Undo</span>
              </button>
              <button
                type="button"
                onClick={() => setLastAction(null)}
                className="text-stone-400 hover:text-stone-200 transition-colors p-1.5 rounded-lg hover:bg-stone-800 cursor-pointer"
                title="Dismiss"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
