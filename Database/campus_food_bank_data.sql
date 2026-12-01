CREATE DATABASE  IF NOT EXISTS `campus_food_bank` /*!40100 DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci */ /*!80016 DEFAULT ENCRYPTION='N' */;
USE `campus_food_bank`;
-- MySQL dump 10.13  Distrib 8.0.46, for Win64 (x86_64)
--
-- Host: localhost    Database: campus_food_bank
-- ------------------------------------------------------
-- Server version	8.0.46

/*!40101 SET @OLD_CHARACTER_SET_CLIENT=@@CHARACTER_SET_CLIENT */;
/*!40101 SET @OLD_CHARACTER_SET_RESULTS=@@CHARACTER_SET_RESULTS */;
/*!40101 SET @OLD_COLLATION_CONNECTION=@@COLLATION_CONNECTION */;
/*!50503 SET NAMES utf8 */;
/*!40103 SET @OLD_TIME_ZONE=@@TIME_ZONE */;
/*!40103 SET TIME_ZONE='+00:00' */;
/*!40014 SET @OLD_UNIQUE_CHECKS=@@UNIQUE_CHECKS, UNIQUE_CHECKS=0 */;
/*!40014 SET @OLD_FOREIGN_KEY_CHECKS=@@FOREIGN_KEY_CHECKS, FOREIGN_KEY_CHECKS=0 */;
/*!40101 SET @OLD_SQL_MODE=@@SQL_MODE, SQL_MODE='NO_AUTO_VALUE_ON_ZERO' */;
/*!40111 SET @OLD_SQL_NOTES=@@SQL_NOTES, SQL_NOTES=0 */;

--
-- Dumping data for table `categories`
--

LOCK TABLES `categories` WRITE;
/*!40000 ALTER TABLE `categories` DISABLE KEYS */;
INSERT INTO `categories` VALUES (7,'Beverages'),(5,'Canned Food'),(3,'Dairy'),(1,'Fruits'),(4,'Grains'),(6,'Snacks'),(2,'Vegetables');
/*!40000 ALTER TABLE `categories` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Dumping data for table `food_items`
--

LOCK TABLES `food_items` WRITE;
/*!40000 ALTER TABLE `food_items` DISABLE KEYS */;
INSERT INTO `food_items` VALUES (1,1,'Apple','Fresh apples',50,5,'2026-12-10','2026-11-30 18:49:23','images/Apples.jpg'),(2,1,'Banana','Fresh bananas',0,3,'2026-12-03','2026-11-30 18:49:23','images/Bananas.jpg'),(3,2,'Carrot','Fresh carrots',40,4,'2026-12-15','2026-11-30 18:49:23','images/Carrots.jpg'),(4,3,'Milk','Whole milk',20,1,'2026-12-08','2026-11-30 18:49:23','images/Milk.jpg'),(5,3,'Cheese','Cheddar cheese',15,2,'2026-12-20','2026-11-30 18:49:23','images/Cheese.jpg'),(6,4,'Rice','White rice',50,1,'2027-06-01','2026-11-30 18:49:23','images/Rice.jpg'),(7,4,'Pasta','Dry pasta',30,3,'2027-06-01','2026-11-30 18:49:23','images/Pasta.jpg'),(8,5,'Canned Beans','Black beans',45,4,'2027-08-01','2026-11-30 18:49:23','images/Canned-Beans.jpg'),(9,6,'Granola Bar','Oat granola bars',60,5,'2027-03-01','2026-11-30 18:49:23','images/Granola Bars.jpg'),(10,7,'Orange Juice','Orange juice bottle',25,2,'2026-12-20','2026-11-30 18:49:23','images/Orange Juice.jpg');
/*!40000 ALTER TABLE `food_items` ENABLE KEYS */;
UNLOCK TABLES;
/*!40103 SET TIME_ZONE=@OLD_TIME_ZONE */;

/*!40101 SET SQL_MODE=@OLD_SQL_MODE */;
/*!40014 SET FOREIGN_KEY_CHECKS=@OLD_FOREIGN_KEY_CHECKS */;
/*!40014 SET UNIQUE_CHECKS=@OLD_UNIQUE_CHECKS */;
/*!40101 SET CHARACTER_SET_CLIENT=@OLD_CHARACTER_SET_CLIENT */;
/*!40101 SET CHARACTER_SET_RESULTS=@OLD_CHARACTER_SET_RESULTS */;
/*!40101 SET COLLATION_CONNECTION=@OLD_COLLATION_CONNECTION */;
/*!40111 SET SQL_NOTES=@OLD_SQL_NOTES */;

-- Dump completed on 2026-11-30 20:20:10
