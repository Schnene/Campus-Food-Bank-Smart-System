// =========================================
// USER VALIDATION
// =========================================

let user = localStorage.getItem("currentUser""schneader");

if (!user) {
    window.location.href = "index.html";
}

// Display user name
document.getElementById("userName").textContent = user;

const welcomeUser = document.getElementById("welcomeUser");

if (welcomeUser) {
    welcomeUser.textContent = user;
}

// =========================================
// INVENTORY DATA
// =========================================

let defaultInventory = [
    { id: 1, name: "Rice", category: "Grains", quantity: 10 },
    { id: 2, name: "Pasta", category: "Grains", quantity: 15 },
    { id: 3, name: "Beans", category: "Canned Goods", quantity: 20 },
    { id: 4, name: "Milk", category: "Dairy", quantity: 20 },
    { id: 5, name: "Potatoes", category: "Vegetables", quantity: 25 },
    { id: 6, name: "Whole Hen", category: "Meat", quantity: 6 },
    { id: 7, name: "Carrots", category: "Vegetables", quantity: 18 },
    { id: 8, name: "Bell Peppers", category: "Vegetables", quantity: 12 },
    { id: 9, name: "Bread", category: "Bakery", quantity: 8 },
    { id: 10, name: "Eggs", category: "Dairy", quantity: 30 },
    { id: 11, name: "Apples", category: "Fruits", quantity: 22 },
    { id: 12, name: "Canned Tuna", category: "Canned Goods", quantity: 14 }
];

let inventory =
    JSON.parse(localStorage.getItem("inventory")) ||
    defaultInventory;

localStorage.setItem(
    "inventory",
    JSON.stringify(inventory)
);

// =========================================
// SHOPPING LIST
// =========================================

let listKey = "list_" + user;

let shoppingList =
    JSON.parse(localStorage.getItem(listKey)) ||
    [];

// =========================================
// SAVE SHOPPING LIST
// =========================================

function saveList() {

    localStorage.setItem(
        listKey,
        JSON.stringify(shoppingList)
    );

    document.getElementById("listCount").textContent =
        shoppingList.length;

    const shoppingCount =
        document.getElementById("shoppingCount");

    if (shoppingCount) {
        shoppingCount.textContent =
            shoppingList.length;
    }
}

// =========================================
// TOAST NOTIFICATIONS
// =========================================

function showToast(text) {

    document.getElementById("toastText").textContent =
        text;

    bootstrap.Toast.getOrCreateInstance(
        document.getElementById("toast"),
        { delay: 1500 }
    ).show();
}

// =========================================
// DISPLAY FOOD INVENTORY
// =========================================

function showFood() {

    let text = document
        .getElementById("search")
        .value
        .toLowerCase();

    let items = inventory.filter(item =>
        item.name.toLowerCase().includes(text) ||
        item.category.toLowerCase().includes(text)
    );

    let grid =
        document.getElementById("foodGrid");

    if (items.length === 0) {

        grid.innerHTML =
            '<p class="text-center">No food items found.</p>';

        return;
    }

    grid.innerHTML = items.map(item => `

        <div class="col-md-4 col-lg-3">

            <div class="card shadow-sm h-100">

                <div class="card-body">

                    <h5 class="fw-bold text-danger">
                        ${item.name}
                    </h5>

                    <hr>

                    <p>
                        <strong>Category:</strong>
                        ${item.category}
                    </p>

                    <p>
                        <strong>Available:</strong>
                        ${item.quantity}
                    </p>

                    <button
                        class="btn btn-danger w-100"
                        onclick="addToList(${item.id})">

                        Add To List

                    </button>

                </div>

            </div>

        </div>

    `).join("");
}

// =========================================
// ADD TO SHOPPING LIST
// =========================================

function addToList(id) {

    let food =
        inventory.find(item => item.id === id);

    let existingItem =
        shoppingList.find(item => item.id === id);

    if (existingItem) {

        if (existingItem.quantity < food.quantity) {

            existingItem.quantity++;

        } else {

            showToast(
                "No more stock available."
            );

            return;
        }

    } else {

        shoppingList.push({
            id: food.id,
            name: food.name,
            category: food.category,
            quantity: 1
        });

    }

    saveList();

    showToast(
        food.name +
        " added to shopping list."
    );
}

// =========================================
// DISPLAY SHOPPING LIST
// =========================================

function showList() {

    let body =
        document.getElementById("listBody");

    document
        .getElementById("emptyMsg")
        .classList.toggle(
            "d-none",
            shoppingList.length > 0
        );

    body.innerHTML = shoppingList.map(item => {

        let max =
            inventory.find(
                inv => inv.id === item.id
            ).quantity;

        return `

            <tr>

                <td>${item.name}</td>

                <td>${item.category}</td>

                <td>

                    <input
                        type="number"
                        min="1"
                        max="${max}"
                        value="${item.quantity}"
                        class="form-control form-control-sm"
                        onchange="updateQty(${item.id}, this.value)"
                    >

                </td>

                <td class="text-end">

                    <button
                        class="btn btn-outline-danger btn-sm"
                        onclick="removeItem(${item.id})">

                        Remove

                    </button>

                </td>

            </tr>

        `;

    }).join("");
}

// =========================================
// UPDATE QUANTITY
// =========================================

function updateQty(id, value) {

    let item =
        shoppingList.find(
            item => item.id === id
        );

    let max =
        inventory.find(
            food => food.id === id
        ).quantity;

    let quantity =
        parseInt(value) || 1;

    item.quantity =
        Math.min(
            Math.max(quantity, 1),
            max
        );

    saveList();
    showList();
}

// =========================================
// REMOVE ITEM
// =========================================

function removeItem(id) {

    shoppingList =
        shoppingList.filter(
            item => item.id !== id
        );

    saveList();
    showList();
}

// =========================================
// CLEAR LIST
// =========================================

function clearList() {

    shoppingList = [];

    saveList();
    showList();

    showToast(
        "Shopping list cleared."
    );
}

// =========================================
// SEARCH
// =========================================

function clearSearch() {

    document.getElementById("search").value = "";

    showFood();
}

// =========================================
// PAGE NAVIGATION
// =========================================

function showPage(page) {

    document
        .getElementById("inventoryPage")
        .classList.toggle(
            "d-none",
            page !== "inventory"
        );

    document
        .getElementById("listPage")
        .classList.toggle(
            "d-none",
            page !== "list"
        );

    if (page === "list") {
        showList();
    }
}

// =========================================
// LOGOUT
// =========================================

function logout() {

    localStorage.removeItem("currentUser");

    window.location.href =
        "index.html";
}

// =========================================
// DASHBOARD STATS
// =========================================

const totalItems =
    document.getElementById("totalItems");

if (totalItems) {
    totalItems.textContent =
        inventory.length;
}

// =========================================
// EVENT LISTENERS
// =========================================

document
    .getElementById("search")
    .addEventListener(
        "input",
        showFood
    );

// =========================================
// INITIALIZE PAGE
// =========================================

showFood();
saveList();