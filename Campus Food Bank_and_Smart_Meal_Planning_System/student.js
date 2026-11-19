// User Login Check

let user = localStorage.getItem("currentUser") || "Schneader";

document.getElementById("userName").textContent = user;

let welcomeUser = document.getElementById("welcomeUser");

if (welcomeUser) {
    welcomeUser.textContent = user;
}


// Inventory

let inventory = JSON.parse(localStorage.getItem("inventory")) || [

    { id: 1, name: "Rice", category: "Grains", quantity: 10 },
    { id: 2, name: "Pasta", category: "Grains", quantity: 15 },
    { id: 3, name: "Beans", category: "Canned Goods", quantity: 20 },
    { id: 4, name: "Milk", category: "Dairy", quantity: 20 },
    { id: 5, name: "Potatoes", category: "Vegetables", quantity: 25 },
    { id: 6, name: "Whole Hen", category: "Meat", quantity: 6 },
    { id: 7, name: "Carrots", category: "Vegetables", quantity: 18 },
    { id: 8, name: "Bell Peppers", category: "Vegetables", quantity: 12 },
    { id: 9, name: "Bread", category: "Bakery", quantity: 8 },
    { id: 10, name: "Eggs", category: "Dairy", quantity: 30 }

];

localStorage.setItem(
    "inventory",
    JSON.stringify(inventory)
);


// Shopping List

let listKey = "list_" + user;

let shoppingList =
    JSON.parse(localStorage.getItem(listKey)) || [];


// Save Shopping List

function saveList() {

    localStorage.setItem(
        listKey,
        JSON.stringify(shoppingList)
    );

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

    let search =
        document.getElementById("search")
        .value
        .toLowerCase();

    let foods =
        inventory.filter(food =>

            food.name.toLowerCase()
            .includes(search)

            ||

            food.category.toLowerCase()
            .includes(search)

        );

    let foodGrid =
        document.getElementById("foodGrid");

    if (foods.length === 0) {

        foodGrid.innerHTML =
            "<p>No food items found.</p>";

        return;
    }

    foodGrid.innerHTML =
        foods.map(food => `

        <div class="col-md-4">

            <div class="card shadow-sm p-3">

                <h5 class="text-danger">
                    ${food.name}
                </h5>

                <p>
                    Category: ${food.category}
                </p>

                <p>
                    Available: ${food.quantity}
                </p>

                <button
                    class="btn btn-danger"
                    onclick="addToList(${food.id})">

                    Add To List

                </button>

            </div>

        </div>

    `).join("");

}


// Add Item

function addToList(id) {

    let food =
        inventory.find(food => food.id === id);

    let item =
        shoppingList.find(food => food.id === id);

    if (item) {

        if (item.quantity < food.quantity) {

            item.quantity++;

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
        food.name + " added."
    );

}


// Show Shopping List

function showList() {

    let listBody =
        document.getElementById("listBody");

    document.getElementById("emptyMsg")
        .classList.toggle(
            "d-none",
            shoppingList.length > 0
        );

    listBody.innerHTML =
        shoppingList.map(item => `

        <tr>

            <td>${item.name}</td>

            <td>${item.category}</td>

            <td>

                <input
                    type="number"
                    value="${item.quantity}"
                    min="1"
                    onchange="updateQty(${item.id}, this.value)"
                >

            </td>

            <td>

                <button
                    class="btn btn-sm btn-danger"
                    onclick="removeItem(${item.id})">

                    Remove

                </button>

            </td>

        </tr>

    `).join("");

}


// Update Quantity

function updateQty(id, qty) {

    let item =
        shoppingList.find(item => item.id === id);

    item.quantity =
        parseInt(qty) || 1;

    saveList();

}


// Remove Item

function removeItem(id) {

    shoppingList =
        shoppingList.filter(
            item => item.id !== id
        );

    saveList();

    showList();

}


// Clear List

function clearList() {

    shoppingList = [];

    saveList();

    showList();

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

function logout() {

    localStorage.removeItem(
        "currentUser"
    );

    location.href = "index.html";

}


// Dashboard Stats

document.getElementById("totalItems")
    .textContent = inventory.length;


// Search Listener

document.getElementById("search")
    .addEventListener(
        "input",
        showFood
    );


// Start Application

showFood();
saveList();