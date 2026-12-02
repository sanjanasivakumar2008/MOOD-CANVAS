
// ======================================
// MOOD CANVAS - MAIN JAVASCRIPT
// ======================================

// Category and subcategory details
const categories = {
    "Animals": ["All Animals", "Birds", "Fish"],
    "Wallpapers": ["PC", "Mobile"],
    "Sunrise & Sunset": ["Sunrise", "Sunset"],
    "Nature": ["Nature"],
    "Fashion": ["Men", "Women"],
    "Food & Drinks": ["Food", "Drinks"]
};

// Current selections
let currentCategory = "All";
let currentSubcategory = "All";
let collectionMode = false;
let pictures = [];
let savedImages = JSON.parse(
    localStorage.getItem("moodCanvasSaved") || "[]"
);

// Database variables
const DB_NAME = "MoodCanvasDatabase";
const STORE_NAME = "pictures";
let database;

// HTML elements
const gallery = document.getElementById("imageGallery");
const searchInput = document.getElementById("searchInput");
const emptyMessage = document.getElementById("emptyMessage");
const galleryTitle = document.getElementById("galleryTitle");
const imageCount = document.getElementById("imageCount");
const subFilterList = document.getElementById("subFilterList");
const categoryCounts = document.getElementById("categoryCounts");
const uploadForm = document.getElementById("uploadForm");
const uploadCategory = document.getElementById("uploadCategory");
const uploadSubcategory = document.getElementById("uploadSubcategory");
const imageFiles = document.getElementById("imageFiles");
const uploadMessage = document.getElementById("uploadMessage");

// ======================================
// 1. OPEN INDEXEDDB DATABASE
// ======================================

function openDatabase() {
    return new Promise((resolve, reject) => {

        const request = indexedDB.open(DB_NAME, 1);

        request.onupgradeneeded = function(event) {
            const db = event.target.result;

            if (!db.objectStoreNames.contains(STORE_NAME)) {
                db.createObjectStore(STORE_NAME, {
                    keyPath: "id",
                    autoIncrement: true
                });
            }
        };

        request.onsuccess = function(event) {
            resolve(event.target.result);
        };

        request.onerror = function() {
            reject(request.error);
        };
    });
}

// ======================================
// 2. LOAD PICTURES FROM DATABASE
// ======================================

function getAllPictures() {
    return new Promise((resolve, reject) => {

        const transaction = database.transaction(
            STORE_NAME, "readonly"
        );

        const store = transaction.objectStore(STORE_NAME);
        const request = store.getAll();

        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
    });
}

// ======================================
// 3. SAVE A PICTURE TO DATABASE
// ======================================

function savePicture(picture) {
    return new Promise((resolve, reject) => {

        const transaction = database.transaction(
            STORE_NAME, "readwrite"
        );

        const store = transaction.objectStore(STORE_NAME);
        const request = store.add(picture);

        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
    });
}

// ======================================
// 4. DELETE A PICTURE
// ======================================

function deletePicture(id) {
    return new Promise((resolve, reject) => {

        const transaction = database.transaction(
            STORE_NAME, "readwrite"
        );

        const store = transaction.objectStore(STORE_NAME);
        const request = store.delete(id);

        request.onsuccess = () => resolve();
        request.onerror = () => reject(request.error);
    });
}

// ======================================
// 5. UPDATE CATEGORY SUBCATEGORIES
// ======================================

function updateUploadSubcategories() {

    const category = uploadCategory.value;
    const options = categories[category];

    uploadSubcategory.innerHTML = "";

    options.forEach(type => {

        const option = document.createElement("option");

        option.value = type;
        option.textContent = type;

        uploadSubcategory.appendChild(option);
    });
}

uploadCategory.addEventListener(
    "change", updateUploadSubcategories
);

// ======================================
// 6. UPLOAD USER PICTURES
// ======================================

uploadForm.addEventListener("submit", async function(event) {

    event.preventDefault();

    const category = uploadCategory.value;
    const subcategory = uploadSubcategory.value;
    const files = Array.from(imageFiles.files);

    if (files.length === 0) {
        uploadMessage.textContent = "Please select your pictures.";
        return;
    }

    const categoryPictures = pictures.filter(
        picture => picture.category === category
    );

    const remaining = 8 - categoryPictures.length;

    if (remaining <= 0) {
        uploadMessage.textContent =
            "This category already has 8 pictures.";
        return;
    }

    if (files.length > remaining) {
        uploadMessage.textContent =
            `You can add only ${remaining} more picture(s) to this category.`;
        return;
    }

    const validFiles = files.filter(file =>
        file.type.startsWith("image/")
    );

    if (validFiles.length !== files.length) {
        uploadMessage.textContent =
            "Please select image files only.";
        return;
    }

    try {

        uploadMessage.textContent = "Adding your pictures...";

        for (const file of validFiles) {

            await savePicture({
                title: file.name.replace(/\.[^/.]+$/, ""),
                category: category,
                type: subcategory,
                file: file,
                createdAt: Date.now()
            });
        }

        await refreshPictures();

        uploadMessage.textContent =
            `${validFiles.length} picture(s) added successfully! ♡`;

        imageFiles.value = "";
        searchInput.value = "";

        collectionMode = false;
        currentCategory = category;
        currentSubcategory = "All";

        updateCategoryButtons();
        showSubFilters();
        displayPictures();

    } catch (error) {

        console.error(error);

        uploadMessage.textContent =
            "Could not save the pictures. Check browser storage space.";
    }
});

// ======================================
// 7. REFRESH PICTURE DATA
// ======================================

async function refreshPictures() {

    pictures = await getAllPictures();

    updateSavedCount();
    updateCategoryCounts();
}

// ======================================
// 8. DISPLAY CATEGORY COUNTS
// ======================================

function updateCategoryCounts() {

    categoryCounts.innerHTML = "";

    Object.keys(categories).forEach(category => {

        const count = pictures.filter(
            picture => picture.category === category
        ).length;

        const span = document.createElement("span");

        span.textContent =
            `${category}: ${count}/8 pictures  ·  `;

        categoryCounts.appendChild(span);
    });
}

// ======================================
// 9. CATEGORY FILTER BUTTONS
// ======================================

document.querySelectorAll(".category-btn").forEach(button => {

    button.addEventListener("click", function() {

        currentCategory = button.dataset.category;
        currentSubcategory = "All";
        collectionMode = false;

        galleryTitle.textContent =
            currentCategory === "All"
                ? "Explore all pictures"
                : currentCategory;

        updateCategoryButtons();
        showSubFilters();
        displayPictures();
    });
});

function updateCategoryButtons() {

    document.querySelectorAll(".category-btn").forEach(button => {

        button.classList.toggle(
            "active",
            button.dataset.category === currentCategory
        );
    });
}

// ======================================
// 10. SUBCATEGORY FILTERS
// ======================================

function showSubFilters() {

    subFilterList.innerHTML = "";

    const options = categories[currentCategory];

    if (!options) return;

    const allOptions = ["All", ...options];

    allOptions.forEach(type => {

        const button = document.createElement("button");

        button.className = "sub-filter-button";
        button.textContent = type;

        if (type === currentSubcategory) {
            button.classList.add("active");
        }

        button.addEventListener("click", function() {

            currentSubcategory = type;

            showSubFilters();
            displayPictures();
        });

        subFilterList.appendChild(button);
    });
}

// ======================================
// 11. DISPLAY PICTURES
// ======================================

function displayPictures() {

    gallery.innerHTML = "";

    const searchText = searchInput.value.toLowerCase().trim();

    const filteredPictures = pictures.filter(picture => {

        const matchesCategory =
            currentCategory === "All" ||
            picture.category === currentCategory;

        const matchesSubcategory =
            currentSubcategory === "All" ||
            picture.type === currentSubcategory;

        const matchesSearch =
            picture.title.toLowerCase().includes(searchText) ||
            picture.category.toLowerCase().includes(searchText) ||
            picture.type.toLowerCase().includes(searchText);

        const matchesCollection =
            !collectionMode || savedImages.includes(picture.id);

        return matchesCategory &&
            matchesSubcategory &&
            matchesSearch &&
            matchesCollection;
    });

    imageCount.textContent =
        `${filteredPictures.length} pictures`;

    emptyMessage.hidden = filteredPictures.length !== 0;

    filteredPictures.forEach(picture => {

        const card = document.createElement("article");
        card.className = "image-card";

        const image = document.createElement("img");

        image.src = URL.createObjectURL(picture.file);
        image.alt = picture.title;
        image.loading = "lazy";

        const info = document.createElement("div");
        info.className = "image-info";

        const title = document.createElement("p");
        title.className = "image-title";
        title.textContent = picture.title;

        const category = document.createElement("p");
        category.className = "image-category";
        category.textContent =
            `${picture.category} · ${picture.type}`;

        const actions = document.createElement("div");
        actions.className = "card-actions";

        const saveButton = document.createElement("button");

        const isSaved = savedImages.includes(picture.id);

        saveButton.className =
            isSaved ? "save-button saved" : "save-button";

        saveButton.textContent =
            isSaved ? "♥ Saved" : "♡ Save";

        saveButton.addEventListener("click", function() {
            toggleSave(picture.id);
        });

        const deleteButton = document.createElement("button");

        deleteButton.className = "delete-button";
        deleteButton.textContent = "Delete";

        deleteButton.addEventListener("click", function() {
            removePicture(picture.id);
        });

        actions.appendChild(saveButton);
        actions.appendChild(deleteButton);

        info.appendChild(title);
        info.appendChild(category);
        info.appendChild(actions);

        card.appendChild(image);
        card.appendChild(info);

        gallery.appendChild(card);
    });
}

// ======================================
// 12. SAVE AND UNSAVE FAVOURITES
// ======================================

function toggleSave(id) {

    if (savedImages.includes(id)) {

        savedImages = savedImages.filter(
            savedId => savedId !== id
        );

    } else {

        savedImages.push(id);
    }

    localStorage.setItem(
        "moodCanvasSaved",
        JSON.stringify(savedImages)
    );

    updateSavedCount();
    displayPictures();
}

// ======================================
// 13. UPDATE SAVED COUNT
// ======================================

function updateSavedCount() {

    document.getElementById("savedCount").textContent =
        savedImages.length;
}

// ======================================
// 14. DELETE PICTURE
// ======================================

async function removePicture(id) {

    const confirmDelete = confirm(
        "Are you sure you want to delete this picture?"
    );

    if (!confirmDelete) return;

    try {

        await deletePicture(id);

        savedImages = savedImages.filter(
            savedId => savedId !== id
        );

        localStorage.setItem(
            "moodCanvasSaved",
            JSON.stringify(savedImages)
        );

        await refreshPictures();
        displayPictures();

    } catch (error) {

        console.error(error);
        alert("Could not delete this picture.");
    }
}

// ======================================
// 15. SEARCH PICTURES
// ======================================

searchInput.addEventListener("input", displayPictures);

document.getElementById("clearSearch").addEventListener(
    "click", function() {

        searchInput.value = "";
        displayPictures();
    }
);

// ======================================
// 16. MY COLLECTION
// ======================================

document.getElementById("collectionButton").addEventListener(
    "click", function() {

        collectionMode = true;
        currentCategory = "All";
        currentSubcategory = "All";

        galleryTitle.textContent = "My Collection ♡";

        document.getElementById("homeButton")
            .classList.remove("active");

        document.getElementById("collectionButton")
            .classList.add("active");

        updateCategoryButtons();
        showSubFilters();
        displayPictures();
    }
);

// ======================================
// 17. HOME BUTTON
// ======================================

function showHome() {

    collectionMode = false;
    currentCategory = "All";
    currentSubcategory = "All";

    searchInput.value = "";

    galleryTitle.textContent = "Explore all pictures";

    document.getElementById("homeButton")
        .classList.add("active");

    document.getElementById("collectionButton")
        .classList.remove("active");

    updateCategoryButtons();
    showSubFilters();
    displayPictures();
}

document.getElementById("homeButton").addEventListener(
    "click", showHome
);

document.getElementById("logoLink").addEventListener(
    "click", function(event) {
        event.preventDefault();
        showHome();
    }
);

// ======================================
// 18. START MOOD CANVAS
// ======================================

async function startMoodCanvas() {

    try {

        database = await openDatabase();

        await refreshPictures();

        updateUploadSubcategories();
        showSubFilters();
        displayPictures();

    } catch (error) {

        console.error(error);

        alert(
            "Could not open Mood Canvas storage. Please use Live Server in your browser."
        );
    }
}

startMoodCanvas();
