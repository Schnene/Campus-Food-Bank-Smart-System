let user = "";
let inventory = [];
let shoppingList = [];
let selectedQuantities = Object.create(null);
const placeholderImage = "/images/food-placeholder.svg";

async function initializeDashboard() {
    try {
        const sessionResponse = await fetch("/api/auth/me");
        if (sessionResponse.status === 401) {
            window.location.replace("/");
            return;
        }
        if (!sessionResponse.ok) {
            throw new Error("Could not verify the current session.");
        }

        const userResult = await sessionResponse.json();
        user = userResult.username;
        document.getElementById("userName").textContent = user;
        document.getElementById("welcomeUser").textContent = user;

        const inventoryResult = await apiRequest("/api/food-items");
        if (!inventoryResult) {
            return;
        }

        inventory = inventoryResult.items;
        populateCategoryFilter(inventoryResult.categories);
        document.getElementById("totalItems").textContent = inventory.filter(
            function (food) {
                return Number(food.quantity) > 0;
            }
        ).length;
        document.getElementById("search").addEventListener("input", showFood);
        document.getElementById("categoryFilter").addEventListener("change", showFood);

        const shoppingListResult = await apiRequest("/api/shopping-list");
        if (!shoppingListResult) {
            return;
        }
        shoppingList = shoppingListResult.items.map(function (item) {
            return Object.assign({}, item, { id: item.food_id });
        });
        showFood();
        saveList();
        showList();
    } catch (error) {
        showInventoryError("Could not load the dashboard. Please try again.");
    }
}

async function apiRequest(url, options) {
    let response;
    try {
        response = await fetch(url, options);
    } catch (error) {
        throw new Error("Could not connect to the server. Please try again.");
    }

    let result;
    try {
        result = await response.json();
    } catch (error) {
        throw new Error("The server returned an invalid response.");
    }
    if (response.status === 401) {
        window.location.replace("/");
        return null;
    }
    if (!response.ok) {
        const error = new Error(
            result.error || "The request could not be completed."
        );
        error.status = response.status;
        throw error;
    }
    return result;
}

async function refreshInventory() {
    const result = await apiRequest("/api/food-items");
    if (!result) {
        return false;
    }
    inventory = result.items;
    populateCategoryFilter(result.categories);
    document.getElementById("totalItems").textContent = inventory.filter(
        function (food) {
            return Number(food.quantity) > 0;
        }
    ).length;
    showFood();
    return true;
}

async function refreshShoppingList() {
    const result = await apiRequest("/api/shopping-list");
    if (!result) {
        return false;
    }
    shoppingList = result.items.map(function (item) {
        return Object.assign({}, item, { id: item.food_id });
    });
    saveList();
    showList();
    showFood();
    return true;
}

async function refreshAfterShoppingListError(error) {
    showToast(error.message || "Could not update your shopping list.");
    if (error.status !== 409) {
        return;
    }
    try {
        await Promise.all([refreshInventory(), refreshShoppingList()]);
    } catch (refreshError) {
        showToast("Could not refresh your inventory and shopping list.");
    }
}

function showInventoryError(message) {
    const alert = document.createElement("p");
    alert.className = "col-12 alert alert-warning";
    alert.textContent = message;
    document.getElementById("foodGrid").replaceChildren(alert);
}

function populateCategoryFilter(categories) {
    const categoryFilter = document.getElementById("categoryFilter");
    const options = [new Option("All categories", "")];
    categories.forEach(function (category) {
        options.push(new Option(category, category));
    });
    categoryFilter.replaceChildren(...options);
}

function maximumAllowed(food) {
    const available = Math.max(0, Number(food.quantity) || 0);
    const dailyLimit = Math.max(
        0,
        (Number(food.item_limit) || 0) - (Number(food.distributed_today) || 0)
    );
    return Math.min(available, dailyLimit);
}

function quantityInList(foodId) {
    const item = shoppingList.find(function (entry) {
        return String(entry.id) === String(foodId);
    });
    return item ? Math.max(0, Number(item.quantity) || 0) : 0;
}

function remainingAllowed(food) {
    return Math.max(0, maximumAllowed(food) - quantityInList(food.id));
}

function selectedQuantity(food) {
    const remaining = remainingAllowed(food);
    if (remaining === 0) {
        selectedQuantities[food.id] = 0;
        return 0;
    }

    const selected = Number(selectedQuantities[food.id]) || 1;
    selectedQuantities[food.id] = Math.min(Math.max(1, selected), remaining);
    return selectedQuantities[food.id];
}

function populateFoodCard(food) {
    const remaining = remainingAllowed(food);
    const selected = selectedQuantity(food);
    const available = Math.max(0, Number(food.quantity) || 0);
    const column = document.createElement("div");
    column.className = "col-12 col-sm-6 col-lg-4";

    const card = document.createElement("article");
    card.className = "card h-100";

    const image = document.createElement("img");
    image.className = "food-image card-img-top";
    image.alt = food.name;
    image.loading = "lazy";
    image.src = food.image_url || placeholderImage;
    image.addEventListener("error", function () {
        if (image.dataset.fallbackApplied) {
            image.removeAttribute("src");
            return;
        }
        image.dataset.fallbackApplied = "true";
        image.src = placeholderImage;
    });

    const body = document.createElement("div");
    body.className = "card-body";

    const title = document.createElement("h5");
    title.className = "card-title text-success";
    title.textContent = food.name;

    const category = document.createElement("p");
    category.className = "mb-1";
    category.textContent = "Category: " + food.category;

    const quantity = document.createElement("p");
    quantity.className = "mb-1";
    quantity.textContent = "Available: " + available;

    const limit = document.createElement("p");
    limit.className = "mb-2";
    limit.textContent = "Daily limit per student: " + food.item_limit;

    body.append(title, category, quantity, limit);
    if (food.description) {
        const description = document.createElement("p");
        description.className = "text-muted small";
        description.textContent = food.description;
        body.append(description);
    }

    const picker = document.createElement("div");
    picker.className = "food-quantity-picker mt-auto mb-2";

    const minusButton = document.createElement("button");
    minusButton.type = "button";
    minusButton.className = "btn btn-outline-secondary btn-sm";
    minusButton.textContent = "-";
    minusButton.setAttribute("aria-label", "Decrease quantity of " + food.name);
    minusButton.disabled = selected <= 1;
    minusButton.addEventListener("click", function () {
        changeSelectedQuantity(food, -1);
    });

    const selectedValue = document.createElement("span");
    selectedValue.className = "food-quantity-value";
    selectedValue.textContent = selected;
    selectedValue.setAttribute("aria-live", "polite");

    const plusButton = document.createElement("button");
    plusButton.type = "button";
    plusButton.className = "btn btn-outline-secondary btn-sm";
    plusButton.textContent = "+";
    plusButton.setAttribute("aria-label", "Increase quantity of " + food.name);
    plusButton.disabled = selected >= remaining || remaining === 0;
    plusButton.addEventListener("click", function () {
        changeSelectedQuantity(food, 1);
    });

    picker.append(minusButton, selectedValue, plusButton);

    const warning = document.createElement("p");
    warning.className = "food-limit-warning mb-2";
    warning.setAttribute("role", "status");
    if (available === 0) {
        warning.textContent = "Out of stock.";
    } else if (remaining === 0) {
        warning.textContent = "You have reached the limit for this item.";
    } else if (selected >= remaining) {
        warning.textContent = "Maximum available quantity selected.";
    }

    const addButton = document.createElement("button");
    addButton.type = "button";
    addButton.className = "btn btn-danger";
    addButton.textContent = "Add To List";
    addButton.disabled = available === 0 || remaining === 0;
    addButton.addEventListener("click", function () {
        addToList(food.id);
    });

    body.append(picker, warning, addButton);
    card.append(image, body);
    column.append(card);
    return column;
}

function changeSelectedQuantity(food, change) {
    const remaining = remainingAllowed(food);
    if (remaining === 0) {
        showToast("You have reached the limit for this item.");
        return;
    }
    const current = selectedQuantity(food);
    const next = Math.max(1, Math.min(remaining, current + change));
    selectedQuantities[food.id] = next;
    showFood();
}

function saveList() {
    document.getElementById("listCount").textContent =
        shoppingList.length;

    let count =
        document.getElementById("shoppingCount");

    if (count) {
        count.textContent =
            shoppingList.length;
    }

}


// Toast Message

function showToast(message) {

    document.getElementById("toastText").textContent =
        message;

    bootstrap.Toast.getOrCreateInstance(
        document.getElementById("toast")
    ).show();

}


// Display Inventory

function showFood() {
    const search = document.getElementById("search").value.trim().toLowerCase();
    const selectedCategory = document.getElementById("categoryFilter").value;
    const foodGrid = document.getElementById("foodGrid");
    const foods = inventory.filter(function (food) {
        const matchesSearch =
            food.name.toLowerCase().includes(search) ||
            food.category.toLowerCase().includes(search) ||
            food.description.toLowerCase().includes(search);
        return matchesSearch &&
            (!selectedCategory || food.category === selectedCategory);
    });

    foodGrid.replaceChildren();
    if (foods.length === 0) {
        const emptyMessage = document.createElement("p");
        emptyMessage.className = "col-12";
        emptyMessage.textContent = "No food items found.";
        foodGrid.append(emptyMessage);
        return;
    }
    foods.forEach(function (food) {
        foodGrid.append(populateFoodCard(food));
    });
}


// Add Item

async function addToList(id) {
    const food = inventory.find(function (item) {
        return String(item.id) === String(id);
    });
    if (!food) {
        return;
    }

    const remaining = remainingAllowed(food);
    const quantity = selectedQuantity(food);
    if (remaining === 0 || quantity > remaining) {
        showToast("You have reached the limit for this item.");
        showFood();
        return;
    }

    try {
        const result = await apiRequest("/api/shopping-list/items", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                food_id: food.id,
                quantity: quantity
            })
        });
        if (!result) {
            return;
        }
        selectedQuantities[food.id] = 1;
        if (await refreshShoppingList()) {
            showToast(
                remainingAllowed(food) === 0
                    ? food.name + " added. Maximum quantity reached."
                    : food.name + " added."
            );
        }
    } catch (error) {
        await refreshAfterShoppingListError(error);
    }
}


// Show Shopping List

function showList() {
    const listBody = document.getElementById("listBody");
    document.getElementById("emptyMsg")
        .classList.toggle(
            "d-none",
            shoppingList.length > 0
        );
    listBody.replaceChildren();
    shoppingList.forEach(function (item) {
        const row = document.createElement("tr");
        const name = document.createElement("td");
        name.textContent = item.name;
        const category = document.createElement("td");
        category.textContent = item.category;
        const quantityCell = document.createElement("td");
        const quantityInput = document.createElement("input");
        quantityInput.type = "number";
        quantityInput.value = item.quantity;
        quantityInput.min = "1";
        quantityInput.max = String(item.max_quantity);
        quantityInput.addEventListener("change", function () {
            updateQty(item.id, quantityInput.value);
        });
        quantityCell.append(quantityInput);
        const actionCell = document.createElement("td");
        const removeButton = document.createElement("button");
        removeButton.className = "btn btn-sm btn-danger";
        removeButton.textContent = "Remove";
        removeButton.addEventListener("click", function () {
            removeItem(item.id);
        });
        actionCell.append(removeButton);
        row.append(name, category, quantityCell, actionCell);
        listBody.append(row);
    });
}


// Update Quantity

async function updateQty(id, qty) {
    const item = shoppingList.find(function (entry) {
        return String(entry.id) === String(id);
    });
    if (!item) {
        return;
    }

    const quantity = Number(qty);
    if (!Number.isInteger(quantity) || quantity <= 0) {
        showToast("Quantity must be a positive whole number.");
        showList();
        return;
    }
    if (quantity > item.max_quantity) {
        showToast("Quantity exceeds available inventory or your remaining daily limit.");
        showList();
        return;
    }

    try {
        const result = await apiRequest(
            "/api/shopping-list/items/" + encodeURIComponent(id),
            {
                method: "PUT",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ quantity: quantity })
            }
        );
        if (result) {
            await refreshShoppingList();
        }
    } catch (error) {
        await refreshAfterShoppingListError(error);
    }
}


// Remove Item

async function removeItem(id) {
    try {
        const result = await apiRequest(
            "/api/shopping-list/items/" + encodeURIComponent(id),
            { method: "DELETE" }
        );
        if (result) {
            await refreshShoppingList();
        }
    } catch (error) {
        await refreshAfterShoppingListError(error);
    }
}


// Clear List

async function clearList() {
    try {
        const result = await apiRequest(
            "/api/shopping-list/items",
            { method: "DELETE" }
        );
        if (result) {
            selectedQuantities = Object.create(null);
            await refreshShoppingList();
        }
    } catch (error) {
        await refreshAfterShoppingListError(error);
    }
}


// Search

function clearSearch() {

    document.getElementById("search").value =
        "";

    showFood();

}


// Switch Pages

function showPage(page) {

    document.getElementById("inventoryPage")
        .classList.toggle(
            "d-none",
            page !== "inventory"
        );

    document.getElementById("listPage")
        .classList.toggle(
            "d-none",
            page !== "list"
        );

    if (page === "list") {
        showList();
    }

}


// Logout

async function logout() {
    try {
        const response = await fetch("/api/auth/logout", { method: "POST" });
        if (!response.ok) {
            throw new Error("Logout request failed.");
        }
        window.location.replace("/");
    } catch (error) {
        showToast("Could not log out. Please try again.");
    }
}


initializeDashboard();